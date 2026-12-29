import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
if (process.env.DATABASE_URL) throw new Error("Use pg_dump for PostgreSQL.");
const dir = process.env.INSIGHT_DATA || ".data";
const db = new DatabaseSync(path.join(dir, "insight.sqlite"), {
  readOnly: true,
});
mkdirSync(path.join(dir, "backups"), { recursive: true });
const target = path.join(dir, "backups", Date.now() + ".sqlite");
await backup(db, target);
const check = new DatabaseSync(target, { readOnly: true });
if (check.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
  throw new Error("Backup validation failed");
console.log("Verified", target);
check.close();
db.close();
