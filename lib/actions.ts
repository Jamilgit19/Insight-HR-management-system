import {
  changeHiring,
  hiringView,
  dispatchSMS,
  smsReady,
  type HiringResult,
} from "./hiring-actions";

import { driveReady } from "./drive";
import { policyAnswer } from "./assistant";
import { setup, confirm } from "./factor";
import { z } from "zod";
import {
  add,
  available,
  bill,
  canLead,
  iso,
  leaveDays,
  makeWorkspace,
  roles,
  sample,
  type Person,
  type Workspace,
  type View,
} from "./model";
import {
  check,
  digest,
  Fault,
  password,
  read,
  save,
  scope,
  ticket,
  token,
  transaction,
  verify,
  type Query,
} from "./storage";
import { board } from "./board";
import { updateBoard } from "./board-actions";
import { eventKinds } from "./model";
import { randomUUID as uid } from "node:crypto";
import { checkout, portal } from "./billing";

const str = z.string().trim().min(1).max(160);
const opt = z.string().trim().max(500).optional();
const email = z.string().trim().max(200).email().toLowerCase();
const date = z.iso.date();
const maybeDate = z.union([date, z.literal("")]).optional();
const pass = z.string().min(10).max(128);
const profile = z.object({
  name: str,
  phone: opt,
  emergency: opt,
  birth: maybeDate,
});
const employee = profile.extend({
  email,
  job: str,
  dept: str,
  role: z.enum(roles).default("Employee"),
  start: date,
  manager: opt,
  location: opt,
  custom: opt,
  salary: opt,
  contractor: z.boolean().optional(),
  balance: z.coerce.number().int().min(0).max(366).optional(),
});
const key = z.string().min(1).max(150);
const now = () => new Date().toISOString();
const hasMail = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export function visible(
  w: Workspace,
  me: Person,
  org: string,
  readAt: string,
): View {
  const admin = me.role === "Owner" || me.role === "Admin";
  const mine = (id: string) => id === me.id;
  const team = (id: string) =>
    mine(id) || admin || w.people.some((p) => p.id === id && canLead(me, p));
  const { customer, subscription, ...clean } = w;
  if (w.trial && w.trial <= iso()) clean.plan = "Start";
  return {
    ...clean,
    board: board(w, iso()).filter(
      (t) => admin || (!t.archived && t.owner === me.id),
    ),
    schedule: (w.schedule ?? []).filter(
      (e) => admin || !e.attendees.length || e.attendees.includes(me.id),
    ),
    hiring: hiringView(w, me),
    me: me.id,
    org,
    now: now(),
    readAt,
    links: {
      drive: admin && !w.demo && driveReady(org),
      sms: admin && !w.demo && smsReady(org),
      subscribed: !!subscription && me.role === "Owner",
      mail: hasMail() && !w.demo,
      payments:
        !!(
          process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET
        ) && !w.demo,
    },
    people: w.people
      .filter((p) => admin || !p.archived)
      .map((p) => {
        const { salary, emergency, phone, balance, custom, birth, ...rest } = p;
        return {
          ...rest,
          ...(mine(p.id) || admin ? { emergency, phone, custom, birth } : {}),
          ...(team(p.id) ? { balance } : {}),
          ...(mine(p.id) || me.role === "Owner" ? { salary } : {}),
        };
      }),
    leaves: w.leaves
      .filter((l) => team(l.person) || l.status === "Approved")
      .map((l) => (team(l.person) ? l : { ...l, type: "Time off", note: "" })),
    docs: w.docs.filter((d) => admin || !d.person || mine(d.person)),
    shifts: w.shifts.filter((s) => team(s.person)),
    goals: w.goals.filter((g) => team(g.person)),
    flows: w.flows
      .filter((f) => team(f.person) || f.tasks.some((t) => mine(t.owner)))
      .map((f) =>
        team(f.person)
          ? f
          : { ...f, tasks: f.tasks.filter((t) => mine(t.owner)) },
      ),
    events: w.events.filter((e) => admin || mine(e.person || "")),
    invoices: me.role === "Owner" ? w.invoices : [],
    queries: w.queries.filter((a) => admin || mine(a.person)),
  };
}
type Data = Record<string, unknown>;
type Delivery = { to: string; subject: string; text: string };
type Output = HiringResult & {
  needCode?: boolean;
  setup?: { qr: string; secret: string };
  recovery?: string;
  view?: View;
  session?: string;
  link?: string;
  url?: string;
  mail?: Delivery;
  message?: string;
  download?: { name: string; data: string };
  backup?: unknown;
  answer?: string;
  companies?: { id: string; name: string }[];
};
export async function handle(
  raw: Data,
  session: string,
  demo: boolean,
  base: string,
): Promise<Output> {
  const { dispatch, ...result } = await processRequest(
    raw,
    session,
    demo,
    base,
  );
  if (!dispatch) return result;
  const delivery = await dispatchSMS(dispatch);
  const fresh = await processRequest({ action: "state" }, session, demo, base);
  return { ...fresh, ...delivery };
}
async function processRequest(
  raw: Data,
  session: string,
  demo: boolean,
  base: string,
): Promise<Output> {
  const action = str.parse(raw.action),
    today = iso();
  if (action === "login" || action === "signup") {
    const address = email.parse(raw.email);
    const hash = digest(action + address);
    await transaction(async (q) => {
      await q("DELETE FROM attempts WHERE expires<?", [now()]);
      await q("DELETE FROM tickets WHERE expires<? AND kind<>'demo-expiry'", [
        now(),
      ]);
      const [r] = await q(
        "INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(keyhash) DO UPDATE SET hits=attempts.hits+1 RETURNING hits",
        [hash, new Date(Date.now() + 600000).toISOString()],
      );
      check(
        Number(r.hits) <= 20,
        "Too many attempts. Try again in ten minutes.",
        429,
      );
    });
    const value = pass.parse(raw.password);
    if (action === "login") {
      const candidates = await transaction((q) =>
        q("SELECT * FROM accounts WHERE email=? AND pass<>''", [address]),
      );
      const matches: typeof candidates = [];
      for (const a of candidates)
        if (await verify(value, a.pass)) matches.push(a);
      if (!candidates.length) await password(value);
      check(matches.length, "Check your email address and password.", 401);
      return transaction(async (q) => {
        const companies: { id: string; name: string }[] = [];
        for (const a of matches) {
          const w = await read(q, a.org);
          if (w.people.some((p) => p.id === a.person && !p.archived))
            companies.push({ id: a.org, name: w.name });
        }
        check(companies.length, "Your account is inactive.");
        if (companies.length > 1 && !raw.org) return { companies };
        const a = matches.find((a) => a.org === (raw.org || companies[0].id));
        check(a && companies.some((c) => c.id === a.org));
        const [factor] = await q(
          "SELECT enabled FROM factors WHERE org=? AND person=? AND enabled='yes'",
          [a.org, a.person],
        );
        if (factor) {
          if (!raw.otp) return { needCode: true };
          await confirm(q, a.org, a.person, raw.otp);
        }
        return { session: await ticket(q, a.org, a.person) };
      });
    }
    const hashed = await password(value);
    return transaction(async (q) => {
      const id = uid(),
        org = uid();
      const w = makeWorkspace(str.parse(raw.company), {
        id,
        name: str.parse(raw.name),
        email: address,
        role: "Owner",
        job: "Founder",
        dept: "Leadership",
        start: today,
        joined: true,
      });
      await scope(q, org);
      await save(q, org, w);
      await q("INSERT INTO accounts(org,person,email,pass) VALUES(?,?,?,?)", [
        org,
        id,
        address,
        hashed,
      ]);
      return { session: await ticket(q, org, id) };
    });
  }
  return transaction(async (q) => {
    if (action === "join") {
      const [t] = await q(
        "DELETE FROM tickets WHERE keyhash=? AND kind='invite' AND expires>? RETURNING *",
        [digest(key.parse(raw.code)), now()],
      );
      check(t, "This invitation has expired or was already used.", 410);
      const w = await read(q, t.org),
        p = w.people.find((p) => p.id === t.person && !p.archived);
      check(p && !w.demo);
      const [existing] = await q(
        "SELECT pass FROM accounts WHERE org=? AND person=?",
        [t.org, p.id],
      );
      check(
        !existing?.pass,
        "This account is already connected. Sign in with your password.",
        409,
      );
      const hashed = raw.password
        ? await password(pass.parse(raw.password))
        : "";
      await q(
        "INSERT INTO accounts(org,person,email,pass) VALUES(?,?,?,?) ON CONFLICT(org,person) DO UPDATE SET pass=CASE WHEN excluded.pass='' THEN accounts.pass ELSE excluded.pass END",
        [t.org, p.id, p.email, hashed],
      );
      p.joined = true;
      w.events.unshift({
        at: now(),
        actor: p.name,
        text: "Accepted invitation",
        person: p.id,
      });
      await save(q, t.org, w);
      return { session: await ticket(q, t.org, p.id) };
    }
    const [t] = await q(
      "SELECT * FROM tickets WHERE keyhash=? AND kind='session' AND expires>?",
      [digest(session), now()],
    );
    if (action === "logout") {
      await q("DELETE FROM tickets WHERE keyhash=?", [digest(session)]);
      return { session: "" };
    }
    if (demo && action === "state" && !t) {
      // Reap only explicitly marked samples. Each new visit processes a small
      // batch in its own workspace scope, even after the owner logged out.
      const cutoff = now();
      const expired = await q(
        "SELECT org FROM tickets WHERE kind='demo-expiry' AND expires<=? ORDER BY expires,org LIMIT 3",
        [cutoff],
      );
      for (const { org } of expired) {
        await scope(q, org);
        const [row] = await q("SELECT state FROM organizations WHERE id=?", [
          org,
        ]);
        if (!row || JSON.parse(row.state).demo !== true) continue;
        const active = await q(
          "SELECT 1 FROM tickets WHERE org=? AND expires>? LIMIT 1",
          [org, cutoff],
        );
        if (active.length) continue;
        await q("DELETE FROM files WHERE org=?", [org]);
        await q("DELETE FROM factors WHERE org=?", [org]);
        await q("DELETE FROM accounts WHERE org=?", [org]);
        await q("DELETE FROM tickets WHERE org=?", [org]);
        await q("DELETE FROM organizations WHERE id=?", [org]);
      }
      const org = uid(),
        w = sample(today);
      await scope(q, org);
      w.board = board(w, today);
      await save(q, org, w);
      await q("INSERT INTO accounts(org,person,email,pass) VALUES(?,?,?,'')", [
        org,
        "p0",
        w.people[0].email,
      ]);
      await ticket(q, org, "p0", "demo-expiry");
      return {
        session: await ticket(q, org, "p0"),
        view: visible(w, w.people[0], org, ""),
      };
    }
    check(t, "Please sign in again.", 401);
    const org = t.org,
      w = await read(q, org),
      me = w.people.find((p) => p.id === t.person && !p.archived);
    check(me && demo === w.demo, "Session unavailable.", 401);
    const [acct] = await q(
      "SELECT lastread,pass FROM accounts WHERE org=? AND person=?",
      [org, me.id],
    );
    check(acct);
    const [factor] = await q(
      "SELECT enabled FROM factors WHERE org=? AND person=? AND enabled='yes'",
      [org, me.id],
    );
    let enabled = !!factor;
    const admin = me.role === "Admin" || me.role === "Owner",
      owner = me.role === "Owner";
    const person = (id: unknown) => {
      const p = w.people.find((x) => x.id === id);
      check(p, "Employee unavailable.", 404);
      return p;
    };
    const target = (id: unknown) => {
      const p = person(id);
      check(!p.archived, "Employee is archived.", 409);
      return p;
    };
    const event = (text: string, p?: Person) => {
      w.events.unshift({ text, person: p?.id, actor: me.name, at: now() });
    };
    const result: Output = {};
    const plan = w.trial && w.trial <= today ? "Start" : w.plan;
    const limits = () => {
      const active = w.people.filter((p) => !p.archived);
      check(
        plan !== "Start" || active.filter((p) => !p.contractor).length <= 10,
        "Start supports up to 10 employees. Review your plan in Billing.",
        409,
      );
      check(
        active.filter((p) => ["Owner", "Admin"].includes(p.role)).length <=
          { Start: 1, Growth: 5, Scale: 25, Enterprise: 9999 }[plan],
        "Your plan has reached its admin limit.",
        409,
      );
    };
    const mail = (p: Person, subject: string, text: string) => {
      if (!demo && hasMail()) result.mail = { to: p.email, subject, text };
    };
    const invite = async (p: Person) => {
      check(
        admin &&
          p.id !== me.id &&
          p.role !== "Owner" &&
          (owner || p.role !== "Admin") &&
          !p.archived,
      );
      check(
        !demo,
        "Create your own workspace to issue private invitations.",
        400,
      );
      const [account] = await q(
        "SELECT pass FROM accounts WHERE org=? AND person=?",
        [org, p.id],
      );
      check(
        !account?.pass,
        "This employee already has a password. They can log in directly.",
        409,
      );
      const code = await ticket(q, org, p.id, "invite");
      result.link = base + "/join#" + code;
      mail(
        p,
        "Welcome to " + w.name,
        "Hi " +
          p.name +
          ",\n\n" +
          me.name +
          " invited you to " +
          w.name +
          ". Join your team within three days using this private link.\n\n" +
          result.link,
      );
      event("Created an invitation for " + p.name, p);
    };
    const upsert = (input: unknown, old?: Person) => {
      check(admin);
      const attrs = employee.parse(input);
      check(
        owner ||
          (!attrs.salary &&
            attrs.role !== "Owner" &&
            attrs.role !== "Admin" &&
            old?.role !== "Owner" &&
            old?.role !== "Admin") ||
          (old?.id === me.id && attrs.role === me.role && !attrs.salary),
      );
      check(attrs.role !== "Owner" || old?.role === "Owner");
      if (old?.id === me.id)
        check(attrs.role === me.role, "You cannot change your own role.", 400);
      if (old?.email !== attrs.email && old?.joined)
        throw new Fault("A connected account must keep its login email.");
      if (w.people.some((p) => p.email === attrs.email && p.id !== old?.id))
        throw new Fault("This email is already in the directory.");
      const p = { ...old, ...attrs, id: old?.id || uid() };
      let boss = p.manager;
      for (let j = 0; boss; j++) {
        check(
          boss !== p.id && j < w.people.length,
          "Reporting lines cannot form a loop.",
          400,
        );
        boss = target(boss).manager;
      }
      if (old) Object.assign(old, p);
      else w.people.push(p);
      limits();
      return p;
    };
    if (action.startsWith("board.")) {
      const task = updateBoard(w, me, raw, today);
      event(
        "Task · " +
          task.title +
          " · " +
          (task.history[0].comment ? "New comment" : task.history[0].text),
      );
    } else if (action.startsWith("hire."))
      Object.assign(result, await changeHiring(w, me, org, q, raw));
    else
      switch (action) {
        case "state":
          break;
        case "read":
          acct.lastread = now();
          await q("UPDATE accounts SET lastread=? WHERE org=? AND person=?", [
            acct.lastread,
            org,
            me.id,
          ]);
          break;
        case "reset": {
          check(demo && owner);
          const seed = sample(today);
          seed.board = board(seed, today);
          await q("DELETE FROM files WHERE org=?", [org]);
          await save(q, org, seed);
          return { view: visible(seed, seed.people[0], org, "") };
        }
        case "profile":
          Object.assign(me, profile.parse(raw));
          event("Updated personal details", me);
          break;
        case "setup": {
          check(
            !demo && !enabled && acct.pass,
            "Set a password before enabling two-step verification.",
            400,
          );
          result.setup = await setup(q, org, me.id, me.email);
          break;
        }
        case "factor": {
          check(!demo && acct.pass);
          check(
            await verify(pass.parse(raw.password), acct.pass),
            "Check your current password.",
            400,
          );
          if (enabled) {
            await confirm(q, org, me.id, raw.otp);
            await q("DELETE FROM factors WHERE org=? AND person=?", [
              org,
              me.id,
            ]);
            enabled = false;
          } else {
            result.recovery = await confirm(q, org, me.id, raw.otp, true);
            enabled = true;
          }
          await q(
            "DELETE FROM tickets WHERE org=? AND person=? AND keyhash<>?",
            [org, me.id, digest(session)],
          );
          event(
            enabled
              ? "Enabled two-step verification"
              : "Disabled two-step verification",
            me,
          );
          break;
        }
        case "password": {
          if (acct.pass)
            check(
              await verify(pass.parse(raw.current), acct.pass),
              "Check your current password.",
              400,
            );
          check(!demo);
          const h = await password(pass.parse(raw.password));
          await q("UPDATE accounts SET pass=? WHERE org=? AND person=?", [
            h,
            org,
            me.id,
          ]);
          await q(
            "DELETE FROM tickets WHERE org=? AND person=? AND keyhash<>?",
            [org, me.id, digest(session)],
          );
          acct.pass = h;
          event("Updated password", me);
          break;
        }
        case "employee": {
          const old = raw.id ? person(raw.id) : undefined,
            oldEmail = old?.email,
            oldSalary = old?.salary,
            oldRole = old?.role;
          const p = upsert(raw, old);
          if (oldSalary !== p.salary)
            event("Updated compensation for " + p.name, p);
          if (oldRole && oldRole !== p.role)
            event("Role changed from " + oldRole + " to " + p.role, p);
          if (old && oldEmail !== p.email)
            await q(
              "DELETE FROM tickets WHERE org=? AND person=? AND kind='invite'",
              [org, p.id],
            );
          event((old ? "Updated " : "Added ") + p.name + " · " + p.role, p);
          if (raw.invite) await invite(p);
          break;
        }
        case "import": {
          check(admin);
          const items = z.array(employee).min(1).max(500).parse(raw.rows);
          for (const row of items) {
            const existing = w.people.find((p) => p.email === row.email);
            if (existing && row.balance !== undefined) {
              check(
                owner ||
                  existing.role === "Employee" ||
                  existing.role === "Manager",
              );
              existing.balance = row.balance;
            } else upsert(row);
          }
          event("Imported " + items.length + " employee records");
          break;
        }
        case "archive": {
          const p = person(raw.id);
          check(
            admin &&
              p.id !== me.id &&
              p.role !== "Owner" &&
              (owner || p.role !== "Admin"),
          );
          p.archived = p.archived ? undefined : today;
          if (!p.archived) limits();
          if (p.archived) {
            await q("DELETE FROM tickets WHERE org=? AND person=?", [
              org,
              p.id,
            ]);
            w.people.forEach((x) => {
              if (x.manager === p.id) x.manager = me.id;
            });
            w.shifts.forEach((s) => {
              if (s.person === p.id && !s.end) s.end = now();
            });
            w.leaves.forEach((l) => {
              if (l.person === p.id && l.status === "Pending")
                l.status = "Canceled";
            });
          }
          event((p.archived ? "Archived " : "Restored ") + p.name, p);
          break;
        }
        case "invite":
          await invite(target(raw.id));
          break;
        case "company":
          check(admin);
          w.name = str.parse(raw.name);
          w.assistant = z.boolean().parse(raw.assistant);
          event("Updated workspace settings");
          break;
        case "policy": {
          check(admin);
          const policy = z
            .object({
              name: str,
              days: z.coerce.number().int().min(0).max(366),
              monthly: z.boolean(),
            })
            .parse(raw);
          const old = w.policies.find(
            (p) => p.name.toLowerCase() === policy.name.toLowerCase(),
          );
          if (old)
            Object.assign(old, { days: policy.days, monthly: policy.monthly });
          else w.policies.push(policy);
          event("Updated " + policy.name + " policy");
          break;
        }
        case "calendar.delete":
        case "calendar.save": {
          check(admin);
          const entries = (w.schedule ??= []);
          const old = entries.find((e) => e.id === raw.id);
          if (raw.id !== undefined || action === "calendar.delete")
            check(old, "Event no longer available.", 404);
          if (action === "calendar.delete") {
            w.schedule = entries.filter((e) => e !== old);
            event("Removed a calendar event");
            break;
          }
          const data = z
            .object({
              title: str,
              kind: z.enum(eventKinds),
              start: z.iso.datetime(),
              end: z.iso.datetime(),
              place: z.string().trim().max(500),
              attendees: z.array(key).max(500),
            })
            .parse(raw);
          const duration = Date.parse(data.end) - Date.parse(data.start);
          check(
            duration > 0 && duration <= 86400000,
            "Choose an end time within 24 hours of the start.",
            400,
          );
          data.attendees = [...new Set(data.attendees)];
          data.attendees.forEach(target);
          if (old) Object.assign(old, data);
          else entries.push({ ...data, id: uid() });
          event(old ? "Updated a calendar event" : "Created a calendar event");
          break;
        }
        case "holiday":
          check(admin);
          w.holidays.push({
            date: date.parse(raw.date),
            name: str.parse(raw.name),
            location: opt.parse(raw.location) || "",
          });
          event("Added a holiday");
          break;
        case "leave": {
          const p = target(raw.person || me.id);
          check(canLead(me, p) || p === me);
          const { start, end, type, note } = z
            .object({
              start: date,
              end: date,
              type: str,
              note: z.string().max(600),
            })
            .parse(raw);
          check(
            end >= start && start.slice(0, 4) === end.slice(0, 4),
            "Choose a date range within one calendar year.",
            400,
          );
          const days = leaveDays(w, p, start, end);
          check(days > 0, "Select at least one working day.", 400);
          check(
            days <= available(w, p, type, end),
            "Insufficient leave balance for these dates.",
            400,
          );
          check(
            !w.leaves.some(
              (l) =>
                l.person === p.id &&
                ["Pending", "Approved"].includes(l.status) &&
                l.start <= end &&
                l.end >= start,
            ),
            "This overlaps another request.",
            409,
          );
          w.leaves.unshift({
            id: uid(),
            person: p.id,
            type,
            start,
            end,
            note,
            days,
            status: "Pending",
          });
          event("Requested " + type.toLowerCase() + " for " + p.name, p);
          const lead =
            w.people.find(
              (x) => x.id === p.manager && !x.archived && canLead(x, p),
            ) || w.people.find((x) => x.role === "Owner");
          if (lead && lead !== me)
            mail(
              lead,
              "New leave request",
              p.name +
                " requested leave from " +
                start +
                " to " +
                end +
                ". Review it in " +
                base +
                "/app/leave",
            );
          break;
        }
        case "decision": {
          const l = w.leaves.find((a) => a.id === raw.id);
          check(
            l && l.status === "Pending",
            "This request is no longer pending.",
            409,
          );
          const p = target(l.person),
            decision = z
              .enum(["Approved", "Declined", "Canceled"])
              .parse(raw.decision);
          check(
            decision === "Canceled"
              ? p === me
              : canLead(me, p) && (me !== p || owner),
          );
          l.status = decision;
          event(decision + " leave for " + p.name + " · " + l.start, p);
          if (p !== me)
            mail(
              p,
              "Leave request update",
              "Your request for " +
                l.start +
                " to " +
                l.end +
                " was " +
                decision.toLowerCase() +
                ".",
            );
          break;
        }
        case "template": {
          check(admin);
          const t = w.templates.find((t) => t.kind === raw.kind);
          check(t);
          t.items = z.array(str).min(1).max(30).parse(raw.items);
          event("Updated " + t.kind + " checklist");
          break;
        }
        case "flow": {
          const p = target(raw.person);
          check(canLead(me, p));
          const kind = z.enum(["Onboarding", "Offboarding"]).parse(raw.kind);
          check(
            !w.flows.some(
              (f) => f.person === p.id && f.tasks.some((t) => !t.done),
            ),
            "Finish the active checklist first.",
            409,
          );
          const tasks = z
            .array(z.object({ name: str, owner: key, due: date }))
            .min(1)
            .max(30)
            .parse(raw.tasks)
            .map((t) => {
              target(t.owner);
              return { ...t, id: uid(), done: false };
            });
          w.flows.unshift({ id: uid(), person: p.id, kind, tasks });
          event("Started " + kind.toLowerCase() + " for " + p.name, p);
          mail(
            p,
            kind + " at " + w.name,
            "Your checklist is ready. Visit " +
              base +
              "/app/onboarding to get started.",
          );
          break;
        }
        case "task": {
          const flow = w.flows.find((f) => f.id === raw.flow),
            task = flow?.tasks.find((t) => t.id === raw.id);
          check(flow && task);
          const p = target(flow.person);
          check(canLead(me, p) || task.owner === me.id);
          task.done = z.boolean().parse(raw.done);
          event((task.done ? "Completed " : "Reopened ") + task.name, p);
          break;
        }
        case "clock": {
          check(plan !== "Start", "Attendance requires Growth or Scale.");
          const live = w.shifts.find((s) => s.person === me.id && !s.end);
          if (live) live.end = now();
          else w.shifts.unshift({ id: uid(), person: me.id, start: now() });
          event(live ? "Clocked out" : "Clocked in", me);
          break;
        }
        case "goal": {
          check(
            ["Scale", "Enterprise"].includes(plan),
            "Performance requires Scale.",
          );
          const p = target(raw.person);
          check(me === p || canLead(me, p));
          w.goals.unshift({
            id: uid(),
            name: str.parse(raw.name),
            person: p.id,
            due: date.parse(raw.due),
            progress: 0,
            feedback: "",
            rating: 0,
          });
          event("Set a goal for " + p.name, p);
          break;
        }
        case "progress": {
          check(
            ["Scale", "Enterprise"].includes(plan),
            "Performance requires Scale.",
          );
          const g = w.goals.find((g) => g.id === raw.id);
          check(g);
          const p = target(g.person);
          check(me === p || canLead(me, p));
          g.progress = z.coerce
            .number()
            .int()
            .min(0)
            .max(100)
            .parse(raw.progress);
          if (canLead(me, p) && me !== p) {
            g.feedback = opt.parse(raw.feedback) || "";
            g.rating = z.coerce.number().int().min(0).max(5).parse(raw.rating);
          }
          event("Updated goal progress for " + p.name, p);
          break;
        }
        case "document": {
          const id = uid(),
            p = raw.person ? target(raw.person) : undefined;
          check(admin || p === me);
          const body = z.string().max(30000).parse(raw.body),
            sign = z.boolean().parse(raw.sign);
          const file = z.string().max(7100000).parse(raw.file);
          check(
            (!!body.trim() || !!file) && (!sign || !!p),
            "Provide a file or text. Signatures require a recipient.",
            400,
          );
          const filename = file ? str.parse(raw.filename) : undefined;
          check(
            !filename || /\.(pdf|txt|docx|png|jpe?g|xlsx|csv)$/i.test(filename),
            "Unsupported file type.",
            400,
          );
          const size =
            Buffer.byteLength(body) + Buffer.from(file, "base64").length;
          check(
            size <= 5242880 &&
              size + w.docs.reduce((n, d) => n + d.size, 0) <=
                (plan === "Start" ? 500 : 2048) * 1048576,
            "File or storage limit exceeded.",
            400,
          );
          w.docs.unshift({
            id,
            name: str.parse(raw.name),
            person: p?.id || "",
            folder: str.parse(raw.folder),
            created: today,
            expires: maybeDate.parse(raw.expires) || "",
            sign,
            size,
            body,
            filename,
          });
          if (file) await q("INSERT INTO files VALUES(?,?,?)", [org, id, file]);
          event("Added document · " + w.docs[0].name, p);
          if (p)
            mail(
              p,
              "New document at " + w.name,
              "Review your document at " + base + "/app/documents",
            );
          break;
        }
        case "sign":
        case "download": {
          const d = w.docs.find((d) => d.id === raw.id);
          check(d && (!d.person || d.person === me.id || admin));
          if (action === "sign") {
            check(d.sign && !d.signed && d.person === me.id);
            check(
              str.parse(raw.name) === me.name,
              "Type your full profile name to sign.",
              400,
            );
            d.signed = me.name;
            d.signedAt = now();
            event("Signed " + d.name, me);
          } else {
            const blob = (
              await q("SELECT data FROM files WHERE org=? AND id=?", [
                org,
                d.id,
              ])
            )[0];
            result.download = {
              name: d.filename || d.name + ".txt",
              data:
                blob?.data ||
                Buffer.from(
                  (d.body || "") +
                    (d.signed
                      ? "\nSigned by " + d.signed + " on " + d.signedAt
                      : ""),
                ).toString("base64"),
            };
            event("Downloaded " + d.name, me);
          }
          break;
        }
        case "ask": {
          check(w.assistant);
          const question = str.parse(raw.question),
            limit = plan === "Start" ? 1 : plan === "Growth" ? 200 : 1000;
          check(
            w.queries.filter((x) =>
              x.at.startsWith(today.slice(0, plan === "Start" ? 10 : 7)),
            ).length < limit,
            "Workspace query limit reached.",
            429,
          );
          check(
            !/\b(hire|fire|promote|terminate|salary|compensation|dismiss|layoff|hiring|firing)\b/i.test(
              question,
            ),
            "For staffing and compensation decisions, speak to your HR team.",
            400,
          );
          const terms =
            question
              .toLowerCase()
              .match(/[a-z]{4,}/g)
              ?.filter(
                (s) =>
                  ![
                    "what",
                    "when",
                    "many",
                    "does",
                    "have",
                    "with",
                    "from",
                    "that",
                    "this",
                  ].includes(s),
              ) || [];
          const hits = w.docs
            .filter((d) => !d.person && d.body)
            .flatMap((d) =>
              d.body!.split(/(?<=[.!?])\s+|\n/).map((line) => ({
                source: d.name,
                line,
                score: terms.filter((t) =>
                  line.toLowerCase().includes(t.replace(/s$/, "")),
                ).length,
              })),
            )
            .sort((a, b) => b.score - a.score);
          result.answer = /balance|remaining/i.test(question)
            ? "You have " +
              available(w, me, "Annual leave", today) +
              " days of annual leave available.\nSource · Leave balances"
            : await policyAnswer(question, hits, !demo);
          w.queries.unshift({
            at: now(),
            person: me.id,
            question,
            answer: result.answer,
          });
          break;
        }
        case "portal":
          check(owner && !demo && w.customer);
          return { url: await portal(w, base) };
        case "plan": {
          check(owner);
          const chosen = z.enum(["Start", "Growth", "Scale"]).parse(raw.plan),
            annual = z.boolean().parse(raw.annual);
          if (chosen === "Growth")
            check(
              w.people.filter(
                (p) => !p.archived && ["Admin", "Owner"].includes(p.role),
              ).length <= 5,
              "Growth supports up to five administrators.",
              409,
            );
          if (!demo && w.subscription) return { url: await portal(w, base) };
          if (!demo && chosen !== "Start")
            return {
              url: await checkout(w, org, chosen, annual, base, me.email),
            };
          if (chosen === "Start")
            check(
              w.people.filter((p) => !p.archived && !p.contractor).length <=
                10 &&
                w.people.filter((p) => !p.archived && p.role === "Admin")
                  .length === 0,
              "Start supports 10 employees and one administrator.",
              409,
            );
          w.plan = chosen;
          w.annual = annual;
          w.trial = "";
          if (demo && chosen !== "Start")
            w.invoices.unshift({
              id: uid(),
              plan: chosen,
              amount: bill(w, chosen, annual),
              at: now(),
            });
          event("Changed plan to " + chosen);
          break;
        }
        case "export":
          check(admin);
          if (raw.report === "Activity log")
            check(
              plan === "Scale" || plan === "Enterprise",
              "Activity exports require Scale.",
            );
          event("Exported " + str.parse(raw.report));
          break;
        case "backup":
          check(owner);
          event("Exported workspace data");
          result.backup = {
            workspace: w,
            files: await q("SELECT id,data FROM files WHERE org=?", [org]),
          };
          break;
        default:
          throw new Fault("Unknown action.");
      }
    if (!["state", "read"].includes(action)) await save(q, org, w);
    return {
      ...result,
      view: {
        ...visible(w, me, org, acct.lastread),
        factor: enabled,
        hasPassword: !!acct.pass,
      },
    };
  });
}
