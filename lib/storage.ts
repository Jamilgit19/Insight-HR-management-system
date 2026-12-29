import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { Pool, PoolClient } from "pg";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Workspace } from "./model";

export const token = () => randomBytes(32).toString("hex");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function password(value: string, salt = token()) {
  const buf = await new Promise<Buffer>((resolve, reject) =>
    scrypt(value, salt, 64, (e, x) => (e ? reject(e) : resolve(x))),
  );
  return salt + "." + buf.toString("hex");
}
export async function verify(value: string, hash: string) {
  const attempt = await password(value, hash.split(".")[0] || token());
  return !!hash && timingSafeEqual(Buffer.from(attempt), Buffer.from(hash));
}
type Row = Record<string, string>;
export type Query = (sql: string, args?: string[]) => Promise<Row[]>;
const schema = `
CREATE TABLE IF NOT EXISTS organizations (id TEXT PRIMARY KEY, state TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS accounts (org TEXT NOT NULL, person TEXT NOT NULL, email TEXT NOT NULL, pass TEXT NOT NULL, lastread TEXT NOT NULL DEFAULT '',PRIMARY KEY(org,person), UNIQUE(org,email));
CREATE INDEX IF NOT EXISTS by_email ON accounts(email);
CREATE TABLE IF NOT EXISTS tickets (keyhash TEXT PRIMARY KEY, org TEXT NOT NULL, person TEXT NOT NULL, kind TEXT NOT NULL, expires TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS files (org TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,PRIMARY KEY(org,id));
CREATE TABLE IF NOT EXISTS factors (org TEXT NOT NULL,person TEXT NOT NULL,secret TEXT NOT NULL,enabled TEXT NOT NULL,laststep BIGINT NOT NULL,recovery TEXT NOT NULL,PRIMARY KEY(org,person));
CREATE TABLE IF NOT EXISTS attempts (keyhash TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires TEXT NOT NULL);`;
const globals = globalThis as typeof globalThis & {
  insightDb?: {
    sqlite?: DatabaseSync;
    pool?: Pool;
    ready?: Promise<unknown>;
    queue: Promise<void>;
  };
};
const db = (globals.insightDb ??= { queue: Promise.resolve() });
const pgQuery =
  (c: Pool | PoolClient): Query =>
  async (sql, args = []) => {
    let n = 0;
    return (
      await c.query(
        sql.replace(/\?/g, () => "$" + ++n),
        args,
      )
    ).rows;
  };
function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
}
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  const connectionString = databaseUrl();
  if (connectionString) {
    const host = new URL(connectionString).hostname;
    const managed =
      host.endsWith(".supabase.co") || host.endsWith(".supabase.com");
    const pool = (db.pool ??= new Pool({
      connectionString,
      max: 2,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 10000,
    }));
    if (!managed)
      await (db.ready ??= pool.query(
        schema +
          ["organizations", "files"]
            .map((t) => {
              const col = t === "organizations" ? "id" : "org";
              return `ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY; ALTER TABLE ${t} FORCE ROW LEVEL SECURITY;
   DO $$ BEGIN CREATE POLICY org_guard ON ${t} USING (${col} = current_setting('app.org',true)) WITH CHECK (${col}=current_setting('app.org',true)); EXCEPTION WHEN duplicate_object THEN NULL; END $$;`;
            })
            .join(""),
      ));
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // The Supabase schema is provisioned separately. Never run workspace
      // queries as the integration's privileged login, even on pooled connections.
      if (managed) {
        await client.query("SET LOCAL ROLE insight_app");
        await client.query("SET LOCAL search_path = pg_catalog, public");
      }
      const value = await fn(pgQuery(client));
      await client.query("COMMIT");
      return value;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  if (process.env.VERCEL === "1") {
    throw new Fault(
      "Workspace database connection is missing. Configure DATABASE_URL or POSTGRES_URL and redeploy.",
      503,
    );
  }
  const dir = process.env.INSIGHT_DATA || path.join(process.cwd(), ".data");
  if (!db.sqlite) {
    mkdirSync(dir, { recursive: true });
    db.sqlite = new DatabaseSync(path.join(dir, "insight.sqlite"));
    db.sqlite.exec(
      "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;" + schema,
    );
  }
  const conn = db.sqlite;
  const prior = db.queue;
  let release!: () => void;
  db.queue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prior;
  try {
    conn.exec("BEGIN IMMEDIATE");
    const result = await fn(
      async (sql, args = []) => conn.prepare(sql).all(...args) as Row[],
    );
    conn.exec("COMMIT");
    return result;
  } catch (e) {
    if (conn.isTransaction) conn.exec("ROLLBACK");
    throw e;
  } finally {
    release();
  }
}
export async function scope(q: Query, org: string) {
  if (databaseUrl()) await q("SELECT set_config('app.org', ?, true)", [org]);
}
export async function read(q: Query, org: string): Promise<Workspace> {
  await scope(q, org);
  const row = (
    await q(
      "SELECT state FROM organizations WHERE id=?" +
        (databaseUrl() ? " FOR UPDATE" : ""),
      [org],
    )
  )[0];
  if (!row) throw new Fault("Workspace unavailable.", 404);
  return JSON.parse(row.state);
}
export async function save(q: Query, org: string, w: Workspace) {
  await q(
    "INSERT INTO organizations(id,state) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state",
    [org, JSON.stringify(w)],
  );
}
export class Fault extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function check(
  ok: unknown,
  reason = "You do not have permission for this action.",
  status = 403,
): asserts ok {
  if (!ok) throw new Fault(reason, status);
}
export async function ticket(
  q: Query,
  org: string,
  person: string,
  kind = "session",
) {
  const raw = token();
  if (kind === "invite")
    await q("DELETE FROM tickets WHERE org=? AND person=? AND kind='invite'", [
      org,
      person,
    ]);
  await q("INSERT INTO tickets VALUES(?,?,?,?,?)", [
    digest(raw),
    org,
    person,
    kind,
    new Date(Date.now() + (kind === "invite" ? 3 : 7) * 86400000).toISOString(),
  ]);
  return raw;
}
