import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handle } from "../lib/actions";
import { available, bill, iso, add } from "../lib/model";

process.env.INSIGHT_DATA = mkdtempSync(join(tmpdir(), "insight-tests-"));
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VERCEL;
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
  const second = await request("", "state", {}, true);
  assert.ok(demo.view?.org);
  assert.notEqual(demo.view?.org, second.view?.org);
  const reset = await request(demo.session!, "reset", {}, true);
  assert.equal(reset.view?.org, demo.view?.org);
  assert.equal(reset.view?.people.filter((p) => !p.archived).length, 128);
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

import { matches, terms, type SMS } from "../lib/recruiting";
test("CV terms match whole skills and flexible whitespace without regex input", () => {
  const job = {
    id: "1",
    title: "Engineer",
    required: terms("C++, C#, .NET, React, Java, c++"),
    preferred: terms("user research, CSS, HTML"),
    closed: false,
  };
  const r = matches(
    job,
    "C++ and C# with .NET, React, JavaScript, User\nResearch, HTML",
  );
  assert.deepEqual(r.required, ["C++", "C#", ".NET", "React"]);
  assert.deepEqual(r.preferred, ["user research", "HTML"]);
  assert.equal(r.complete, false);
});
test("recruiting permissions, interview conflicts, automatic notifications and SMS lifecycle", async () => {
  const a = await owner("Hiring"),
    b = await owner("Different");
  const lead = await addPerson(a, "Manager", "panel@example.org"),
    peer = await addPerson(a, "Employee", "else@example.org");
  const act = (action: string, v: Record<string, unknown> = {}) =>
    request(a, "hire." + action, v);
  const job = (
    await act("job", {
      title: "Engineer",
      required: "React, CSS",
      preferred: "Node",
    })
  ).createdId!;
  const c = (
    await act("candidate", {
      job,
      name: "Jamie",
      email: "applicant@example.org",
      cv: "Private phrase: react and CSS.",
      note: "Confidential",
      file: "SmFtaWU=",
      filename: "cv.txt",
    })
  ).createdId!;
  assert.equal((await get(a)).hiring!.candidates[0].stage, "Applied");
  await act("stage", { id: c, stage: "Shortlisted" });
  await assert.rejects(request(b, "hire.download", { id: c }));
  const t = {
    person: lead.id,
    phone: "+12025550108",
    consent: true,
    active: true,
  };
  await act("interviewer", t);
  const panel = {
    candidate: c,
    start: "2028-02-10T09:00:00.000Z",
    round: "Design",
    place: "Room 1",
    duration: 60,
    panel: [lead.id],
    status: "Scheduled",
  };
  const id = (await act("meeting", panel)).createdId!;
  await assert.rejects(
    act("meeting", { ...panel, start: "2028-02-10T09:30:00.000Z" }),
  );
  assert.equal((await get(peer.s)).hiring!.candidates.length, 0);
  const view = await get(lead.s);
  assert.equal(view.hiring!.meetings.length, 1);
  assert.match(view.events[0].text, /Scheduled/);
  assert.ok(!JSON.stringify(view).includes("Private phrase"));
  for (const action of [
    "download",
    "stage",
    "candidate",
    "job",
    "send",
    "draft",
    "interviewer",
  ])
    await assert.rejects(request(lead.s, "hire." + action, { id: c }));
  await request(lead.s, "hire.feedback", { id, text: "Follow up on tools." });
  await assert.rejects(
    request(peer.s, "hire.feedback", { id, text: "Private" }),
  );
  const draft = async (version: number) =>
    (
      await act("draft", {
        meeting: id,
        version,
        to: t.person,
        text: "Interview status update",
      })
    ).view!.hiring!.messages[0];
  const send = (s: SMS) =>
    act("send", {
      id: s.id,
      at: s.at,
      phone: s.phone,
      text: s.text,
      confirm: true,
    });
  const s1 = await draft(1);
  await act("meeting", { ...panel, id, version: 1, status: "Confirmed" });
  await assert.rejects(send(s1), /interview changed/i);
  const s2 = await draft(2);
  await act("interviewer", { ...t, consent: false });
  await assert.rejects(send(s2), /consent/);
  await act("interviewer", t);
  await assert.rejects(send(s2), /not configured/);
  const original = globalThis.fetch;
  let calls = 0;
  try {
    process.env.INSIGHT_SMS_ORG = (await get(a)).org;
    process.env.TWILIO_ACCOUNT_SID = "AC" + "0".repeat(32);
    process.env.TWILIO_AUTH_TOKEN = "stub";
    process.env.TWILIO_FROM = "+12025550109";
    globalThis.fetch = async (url, opts) => {
      calls++;
      assert.match(String(url), /api.twilio.com/);
      if (opts?.method === "POST")
        assert.equal((opts.body as URLSearchParams).get("To"), t.phone);
      return Response.json({
        sid: "SM" + "0".repeat(32),
        status: calls === 1 ? "queued" : "delivered",
      });
    };
    const pair = await Promise.allSettled([send(s2), send(s2)]);
    assert.equal(pair.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(calls, 1);
    assert.equal((await get(a)).hiring!.messages[0].status, "Queued");
    const r = await act("refresh", { id: s2.id });
    assert.equal(r.view!.hiring!.messages[0].status, "Delivered");
  } finally {
    globalThis.fetch = original;
    delete process.env.INSIGHT_SMS_ORG;
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM;
  }
});

test("Drive folder settings and applicant call history are restricted to the correct company", async () => {
  const { authorizedFolder } = await import("../lib/drive");
  const s = await owner("Cloud"),
    other = await owner("NoAccess");
  const employee = await addPerson(s, "Employee", "staff@example.org");
  const job = (
    await request(s, "hire.job", {
      title: "Developer",
      required: "CSS",
      preferred: "React",
    })
  ).createdId!;
  const data = {
    id: job,
    folder: "https://drive.google.com/drive/folders/abc123456789",
  };
  const w = await get(s);
  process.env.INSIGHT_DRIVE_ORG = w.org;
  process.env.GOOGLE_APPLICATION_CREDENTIALS = "mock-only";
  try {
    await request(s, "hire.folder", data);
    assert.equal(await authorizedFolder(s, job), "abc123456789");
    await assert.rejects(authorizedFolder(employee.s, job));
    await assert.rejects(authorizedFolder(other, job));
    await assert.rejects(request(other, "hire.folder", data));
    const input = {
      job,
      name: "Gina Doe",
      email: "gina@example.org",
      source: "drive:file-one",
      phone: "+12025550123",
      cv: "CSS",
      note: "",
    };
    const c = (await request(s, "hire.candidate", input)).createdId!;
    await assert.rejects(
      request(s, "hire.candidate", {
        ...input,
        email: "different@example.org",
      }),
    );
    await request(s, "hire.call", {
      id: c,
      status: "Reached",
      note: "Private contact log",
    });
    await request(s, "hire.interviewer", {
      person: employee.id,
      phone: "",
      active: true,
      consent: false,
    });
    await request(s, "hire.meeting", {
      candidate: c,
      round: "Technical",
      start: "2029-04-10T10:00:00.000Z",
      duration: 45,
      place: "Studio",
      panel: [employee.id],
      status: "Scheduled",
    });
    const panel = JSON.stringify((await get(employee.s)).hiring);
    for (const secret of [
      "Private contact log",
      "+12025550123",
      "abc123456789",
      "drive:file-one",
    ])
      assert.ok(!panel.includes(secret));
    await assert.rejects(
      request(employee.s, "hire.call", { id: c, status: "Reached", note: "" }),
    );
    await assert.rejects(
      request(other, "hire.call", { id: c, status: "Reached", note: "" }),
    );
  } finally {
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    delete process.env.INSIGHT_DRIVE_ORG;
  }
});

test("calendar events respect company boundaries, audiences, roles and time ranges", async () => {
  const s = await owner("CedarCalendar"),
    other = await owner("WillowCalendar");
  const a = await addPerson(s, "Employee", "staff1@example.com"),
    b = await addPerson(s, "Employee", "staff2@example.com");
  const data = {
    title: "Mentoring",
    kind: "Training",
    start: "2027-01-02T10:00:00.000Z",
    end: "2027-01-02T11:00:00.000Z",
    attendees: [a.id],
    place: "Studio",
  };
  await assert.rejects(request(a.s, "calendar.save", data));
  await assert.rejects(
    request(s, "calendar.save", { ...data, end: data.start }),
  );
  await assert.rejects(
    request(s, "calendar.save", {
      ...data,
      attendees: [(await get(other)).me],
    }),
  );
  await request(s, "calendar.save", data);
  const { id } = (await get(a.s)).schedule![0];
  assert.equal((await get(b.s)).schedule?.length, 0);
  assert.equal((await get(other)).schedule?.length, 0);
  await assert.rejects(request(a.s, "calendar.delete", { id }));
  await request(s, "calendar.save", {
    ...data,
    id,
    title: "Workshop",
    attendees: [],
  });
  assert.equal((await get(b.s)).schedule![0].title, "Workshop");
  await request(s, "calendar.delete", { id });
  assert.equal((await get(s)).schedule?.length, 0);
});

test("task board scopes assignments, rejects stale writes and syncs progress", async () => {
  const s = await owner("BoardOwner"),
    other = await owner("DifferentBoard");
  const a = await addPerson(s, "Employee", "taskstaff@example.com"),
    b = await addPerson(s, "Employee", "otherstaff@example.com");
  const data = {
    title: "Hiring brief",
    description: "Complete brief",
    area: "Hiring",
    phase: "To do",
    due: iso(),
    owner: a.id,
    priority: "High",
    steps: ["Draft brief", "Submit brief"],
  };
  await assert.rejects(request(a.s, "board.create", data));
  await assert.rejects(
    request(s, "board.create", { ...data, owner: (await get(other)).me }),
  );
  await request(s, "board.create", data);
  const { id } = (await get(a.s)).board![0];
  assert.equal((await get(other)).board!.length, 0);
  assert.equal((await get(b.s)).board!.length, 0);
  await assert.rejects(
    request(b.s, "board.move", { id, phase: "Done", version: 1 }),
  );
  await assert.rejects(request(a.s, "board.edit", { ...data, id, version: 1 }));
  await request(a.s, "board.step", { id, version: 1, index: 0, done: true });
  await assert.rejects(
    request(s, "board.move", { id, version: 1, phase: "Done" }),
  );
  await request(a.s, "board.comment", {
    id,
    version: 2,
    text: "Draft finished",
  });
  await request(a.s, "board.move", { id, version: 3, phase: "Done" });
  let task = (await get(s)).board![0];
  assert.ok(task.steps.every((x) => x.done));
  assert.equal(task.history[1].text, "Draft finished");
  await request(s, "board.move", {
    id,
    phase: "In progress",
    version: 4,
    restoreSteps: [true, false],
  });
  await request(s, "board.edit", { ...data, id, version: 5, owner: b.id });
  assert.equal((await get(a.s)).board!.length, 0);
  task = (await get(b.s)).board![0];
  assert.deepEqual(
    task.steps.map((x) => x.done),
    [true, false],
  );
  await assert.rejects(request(b.s, "board.archive", { id, version: 6 }));
  await request(s, "board.archive", { id, version: 6 });
  assert.equal((await get(b.s)).board!.length, 0);
  await request(s, "board.restore", { id, version: 7 });
  assert.equal((await get(b.s)).board!.length, 1);
});

import { transaction } from "../lib/storage";
test("expired samples are removed while active and private workspaces survive", async () => {
  const privateOwner = await owner("Retained");
  const first = await request("", "state", {}, true);
  const second = await request("", "state", {}, true);
  await transaction(async (q) => {
    await q("UPDATE tickets SET expires='' WHERE org=?", [first.view!.org]);
    await q(
      "UPDATE tickets SET expires='' WHERE org=? AND kind='demo-expiry'",
      [second.view!.org],
    );
  });
  await request("", "state", {}, true);
  await transaction(async (q) => {
    assert.equal(
      (await q("SELECT id FROM organizations WHERE id=?", [first.view!.org]))
        .length,
      0,
    );
    assert.equal(
      (await q("SELECT org FROM accounts WHERE org=?", [first.view!.org]))
        .length,
      0,
    );
  });
  assert.equal(
    (await request(second.session!, "state", {}, true)).view?.org,
    second.view!.org,
  );
  assert.equal((await get(privateOwner)).demo, false);
});
