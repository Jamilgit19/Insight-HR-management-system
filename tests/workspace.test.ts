import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handle } from "../lib/actions";
import { available, bill, iso, add } from "../lib/model";

process.env.INSIGHT_DATA = mkdtempSync(join(tmpdir(), "insight-tests-"));
delete process.env.DATABASE_URL;
delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;
const request = (
  session: string,
  action: string,
  data: Record<string, unknown> = {},
  demo = false,
) => handle({ action, ...data }, session, demo, "http://localhost:3210");
const get = async (s: string) => (await request(s, "state")).view!;
const password = "Example-pass-12";
async function owner(company: string) {
  const email = company.toLowerCase() + "@example.org";
  const res = await request("", "signup", {
    name: "Owner " + company,
    company,
    email,
    password,
  });
  return res.session!;
}
const person = {
  name: "Sam Lee",
  email: "sam@example.org",
  job: "Designer",
  dept: "Design",
  role: "Employee",
  start: "2025-06-01",
};
async function addPerson(
  s: string,
  role = "Employee",
  email = person.email,
  manager = "",
) {
  const r = await request(s, "employee", {
    ...person,
    role,
    email,
    manager,
    invite: true,
  });
  const code = r.link!.split("#")[1];
  const user = await request("", "join", { code });
  return { code, s: user.session!, id: (await get(user.session!)).me };
}
test("sessions require a password or a single-use invitation", async () => {
  const s = await owner("Birch");
  await assert.rejects(
    request("", "login", {
      email: "birch@example.org",
      password: "a wrong password",
    }),
  );
  const login = await request("", "login", {
    email: "birch@example.org",
    password,
  });
  assert.equal((await get(login.session!)).org, (await get(s)).org);
  const employee = await addPerson(s);
  await assert.rejects(request("", "join", { code: employee.code }));
  await request(employee.s, "password", { password });
  const connected = await request("", "login", {
    email: person.email,
    password,
  });
  assert.equal((await get(connected.session!)).me, employee.id);
  await request(s, "archive", { id: employee.id });
  await assert.rejects(get(employee.s));
  await assert.rejects(get(connected.session!));
  await request(s, "archive", { id: employee.id });
  assert.equal(
    (await get(s)).people.find((p) => p.id === employee.id)?.archived,
    undefined,
  );
  await request(s, "logout");
  await assert.rejects(get(s));
});
test("company and demo isolation across resource actions", async () => {
  const a = await owner("Aster"),
    b = await owner("Lake");
  const p = await addPerson(a);
  const view = await get(a);
  assert.notEqual(view.org, (await get(b)).org);
  assert.equal((await get(b)).people.length, 1);
  const l = (
    await request(a, "leave", {
      person: p.id,
      type: "Annual leave",
      start: "2027-03-01",
      end: "2027-03-02",
      note: "",
    })
  ).view!.leaves[0];
  const flow = (
    await request(a, "flow", {
      kind: "Onboarding",
      person: p.id,
      tasks: [{ name: "Read notes", owner: p.id, due: iso() }],
    })
  ).view!.flows[0];
  const goal = (
    await request(a, "goal", { person: p.id, name: "Team project", due: iso() })
  ).view!.goals[0];
  const d = (
    await request(a, "document", {
      name: "Contract",
      folder: "HR",
      person: p.id,
      body: "Private",
      sign: true,
      file: "",
    })
  ).view!.docs[0];
  for (const [action, body] of Object.entries({
    employee: { ...person, id: p.id },
    archive: { id: p.id },
    invite: { id: p.id },
    leave: { person: p.id },
    decision: { id: l.id, decision: "Approved" },
    goal: { person: p.id },
    progress: { id: goal.id, progress: 90 },
    flow: { person: p.id },
    task: { flow: flow.id, id: flow.tasks[0].id, done: true },
    document: { person: p.id },
    sign: { id: d.id },
    download: { id: d.id },
  }))
    await assert.rejects(request(b, action, body), action);
  assert.ok(
    !JSON.stringify((await request(b, "backup")).backup).includes("Private"),
  );
  await assert.rejects(request(a, "state", {}, true));
  const demo = await request("", "state", {}, true);
  await assert.rejects(get(demo.session!));
  assert.equal(demo.view?.people.filter((p) => !p.archived).length, 128);
});
test("employee permissions, assigned manager approval and calendars", async () => {
  const a = await owner("Fern");
  const manager = await addPerson(a, "Manager", "manager@example.org");
  const p = await addPerson(a, "Employee", "direct@example.org", manager.id);
  const peer = await addPerson(a, "Employee", "peer@example.org");
  for (const action of [
    "employee",
    "backup",
    "company",
    "export",
    "policy",
    "holiday",
    "archive",
    "plan",
    "import",
    "invite",
    "template",
  ])
    await assert.rejects(request(p.s, action, { ...person, id: peer.id }));
  await request(a, "holiday", { name: "Holiday", date: "2027-03-02" });
  const input = {
    type: "Annual leave",
    start: "2027-03-01",
    end: "2027-03-07",
    note: "Personal reason",
  };
  const w = (await request(p.s, "leave", input)).view!,
    l = w.leaves[0];
  assert.equal(l.days, 4);
  assert.equal(
    available(
      w,
      w.people.find((x) => x.id === p.id)!,
      input.type,
      input.end,
    ),
    16,
  );
  await assert.rejects(request(p.s, "leave", input));
  await assert.rejects(
    request(p.s, "leave", { ...input, start: "2027-03-13", end: "2027-03-14" }),
  );
  await assert.rejects(
    request(p.s, "decision", { id: l.id, decision: "Approved" }),
  );
  assert.equal((await get(peer.s)).leaves.length, 0);
  await request(manager.s, "decision", { id: l.id, decision: "Approved" });
  const shared = (await get(peer.s)).leaves[0];
  assert.equal(shared.type, "Time off");
  assert.equal(shared.note, "");
  await assert.rejects(
    request(a, "decision", { id: l.id, decision: "Declined" }),
  );
});
test("private attachments, signatures and audit history", async () => {
  const a = await owner("Sun");
  const p = await addPerson(a),
    other = await addPerson(a, "Employee", "other@example.org");
  const file = Buffer.from("File body").toString("base64");
  const d = (
    await request(a, "document", {
      name: "Policy",
      folder: "Personal",
      person: p.id,
      file,
      filename: "test.txt",
      body: "",
      sign: true,
    })
  ).view!.docs[0];
  assert.equal((await get(other.s)).docs.length, 0);
  await assert.rejects(request(other.s, "download", { id: d.id }));
  assert.equal(
    (await request(p.s, "download", { id: d.id })).download?.data,
    file,
  );
  await assert.rejects(request(a, "sign", { id: d.id, name: "Owner Sun" }));
  await request(p.s, "sign", { id: d.id, name: person.name });
  await assert.rejects(request(p.s, "sign", { id: d.id, name: person.name }));
  const w = await get(a);
  assert.equal(w.docs[0].signed, person.name);
  assert.equal(w.events[0].text, "Signed Policy");
});
test("imports roll back as a unit, clocks persist and Start limits apply", async () => {
  const a = await owner("Blue");
  await assert.rejects(request(a, "import", { rows: [person, person] }));
  assert.equal((await get(a)).people.length, 1);
  await request(a, "clock");
  assert.equal((await get(a)).shifts[0].end, undefined);
  await request(a, "clock");
  assert.ok((await get(a)).shifts[0].end);
  await request(a, "plan", { plan: "Start", annual: false });
  await assert.rejects(request(a, "clock"));
  await request(a, "import", {
    rows: Array.from({ length: 9 }, (_, i) => ({
      ...person,
      email: i + "@example.org",
    })),
  });
  await assert.rejects(request(a, "employee", person));
  assert.equal(bill(await get(a), "Growth", true), 600);
});

test("two-step sign-in, one-use codes and recovery", async () => {
  const { authenticator } = await import("../lib/factor");
  const session = await owner("Violet");
  const pair = (await request(session, "setup")).setup!;
  assert.ok(pair.qr.startsWith("data:image/png"));
  const otp = authenticator(pair.secret).generate();
  const r = await request(session, "factor", { password, otp });
  assert.ok(r.recovery);
  assert.equal(r.view?.factor, true);
  assert.equal(JSON.stringify(r.view).includes(pair.secret), false);
  const login = { email: "violet@example.org", password };
  assert.equal((await request("", "login", login)).needCode, true);
  await assert.rejects(request("", "login", { ...login, otp }));
  const code = authenticator(pair.secret).generate({
    timestamp: Date.now() + 30000,
  });
  const signed = await request("", "login", { ...login, otp: code });
  assert.ok(signed.session);
  await assert.rejects(request("", "login", { ...login, otp: code }));
  const recovered = await request("", "login", { ...login, otp: r.recovery });
  assert.equal((await get(recovered.session!)).factor, false);
});
test("policy search excludes private files and can be disabled", async () => {
  const s = await owner("Maple");
  const w = await get(s);
  await request(s, "document", {
    name: "Private",
    folder: "Personal",
    person: w.me,
    body: "A private sentence about training.",
    sign: false,
    file: "",
  });
  const query = async () =>
    request(s, "ask", { question: "When is training?" });
  assert.match((await query()).answer!, /No matching/);
  await request(s, "document", {
    name: "Welcome guide",
    folder: "Company",
    person: "",
    body: "Training takes place every Tuesday.",
    sign: false,
    file: "",
  });
  assert.match((await query()).answer!, /Tuesday.*\nSource · Welcome guide/);
  await request(s, "company", { name: w.name, assistant: false });
  await assert.rejects(query());
});
