import { randomUUID as uid } from "node:crypto";
import { folderId, callStates } from "./screening";
import { driveReady } from "./drive";
import { z } from "zod";
import type { Workspace, Person } from "./model";
import { check, Fault, type Query, read, save, transaction } from "./storage";
import {
  hiring,
  live,
  overlaps,
  stages,
  statuses,
  terms,
  stamp,
  type SMS,
  type Meeting,
} from "./recruiting";

const nonempty = z.string().trim().min(1).max(120);
const phone = /^\+[1-9]\d{7,14}$/;
const now = () => new Date().toISOString();
export function smsReady(org: string) {
  return (
    process.env.INSIGHT_SMS_ORG === org &&
    /^AC[a-f\d]{32}$/i.test(process.env.TWILIO_ACCOUNT_SID || "") &&
    !!process.env.TWILIO_AUTH_TOKEN &&
    phone.test(process.env.TWILIO_FROM || "")
  );
}
export function hiringView(w: Workspace, me: Person) {
  const h = w.hiring || hiring(w.demo, now().slice(0, 10));
  if (["Owner", "Admin"].includes(me.role)) return h;
  const meetings = h.meetings
    .filter((m) => m.panel.includes(me.id))
    .map((m) => ({
      ...m,
      feedback: m.feedback.filter((f) => f.person === me.id),
    }));
  const candidates = h.candidates
    .filter((c) => meetings.some((m) => m.candidate === c.id))
    .map((c) => ({
      id: c.id,
      name: c.name,
      job: c.job,
      added: c.added,
      email: "",
      cv: "",
      filename: "",
      note: "",
      stage: "Interview" as const,
    }));
  return {
    meetings,
    candidates,
    jobs: h.jobs
      .filter((j) => candidates.some((c) => c.job === j.id))
      .map((j) => ({
        id: j.id,
        title: j.title,
        closed: j.closed,
        required: [],
        preferred: [],
      })),
    messages: [],
    team: h.team.filter((t) => t.person === me.id),
  };
}
type JobRequest = { org: string; id: string; refresh: boolean };
export type HiringResult = {
  dispatch?: JobRequest;
  download?: { name: string; data: string };
  message?: string;
  createdId?: string;
};
export async function changeHiring(
  w: Workspace,
  me: Person,
  org: string,
  q: Query,
  v: Record<string, unknown>,
): Promise<HiringResult> {
  const h = (w.hiring ??= hiring(w.demo, now().slice(0, 10)));
  const admin = ["Owner", "Admin"].includes(me.role);
  const action = v.action;
  const log = (text: string, person?: string) =>
    w.events.unshift({ at: now(), actor: me.name, text, person });
  const person = (id: string) =>
    w.people.find((p) => p.id === id && !p.archived);
  const meeting = (id: unknown) => {
    const m = h.meetings.find((m) => m.id === id);
    check(m, "Interview unavailable.", 404);
    return m;
  };
  const candidate = (id: unknown) => {
    const c = h.candidates.find((c) => c.id === id);
    check(c, "Candidate unavailable.", 404);
    return c;
  };
  if (action === "hire.feedback") {
    const m = meeting(v.id);
    check(m.panel.includes(me.id));
    check(m.status !== "Canceled", "This interview has been canceled.", 409);
    m.feedback = m.feedback.filter((f) => f.person !== me.id);
    m.feedback.push({
      person: me.id,
      text: z.string().trim().min(1).max(2000).parse(v.text),
      at: now(),
    });
    log("Added feedback for " + candidate(m.candidate).name, me.id);
    return {};
  }
  check(admin);
  switch (action) {
    case "hire.folder": {
      const j = h.jobs.find((j) => j.id === v.id && !j.closed);
      check(
        j && !w.demo && driveReady(org),
        "Drive is not enabled for this workspace.",
        403,
      );
      const value = z.string().trim().max(700).parse(v.folder);
      const id = folderId(value);
      check(!value || id, "Paste a Google Drive folder URL or ID.", 400);
      j.folder = id;
      log((id ? "Connected" : "Disconnected") + " Drive folder · " + j.title);
      break;
    }
    case "hire.call": {
      const c = candidate(v.id);
      const status = z.enum(callStates).parse(v.status);
      const note = z.string().trim().max(600).parse(v.note);
      c.call = status;
      c.calls = [{ at: now(), by: me.name, status, note }, ...(c.calls || [])];
      log("Call log · " + c.name + " · " + status);
      break;
    }
    case "hire.job": {
      const old = h.jobs.find((j) => j.id === v.id);
      check(!v.id || old);
      const title = nonempty.parse(v.title),
        required = terms(z.string().max(1000).parse(v.required)),
        preferred = terms(z.string().max(1000).parse(v.preferred));
      check(
        !h.jobs.some(
          (j) => j !== old && j.title.toLowerCase() === title.toLowerCase(),
        ),
        "This job title already exists.",
        409,
      );
      const all = [...required, ...preferred];
      check(
        required.length && all.length <= 30 && all.every((t) => t.length <= 60),
        "Add at least one required term. Use up to 30 terms of 60 characters each.",
        400,
      );
      check(
        new Set(all.map((t) => t.toLowerCase())).size === all.length,
        "Use each term in only one group.",
        400,
      );
      const job = {
        title,
        required,
        preferred,
        closed: v.closed === true,
        id: old?.id || uid(),
      };
      if (old) Object.assign(old, job);
      else h.jobs.unshift(job);
      log("Updated job and CV keywords · " + title);
      return { createdId: job.id };
    }
    case "hire.candidate": {
      const data = z
        .object({
          name: nonempty,
          email: z.string().trim().email().max(254).toLowerCase(),
          job: nonempty,
          cv: z.string().trim().min(1).max(50000),
          phone: z
            .string()
            .trim()
            .max(32)
            .refine(
              (s) => !s || /^\+?[0-9() .-]{7,31}$/.test(s),
              "Check the candidate phone number.",
            )
            .optional(),
          source: z.string().trim().max(220).optional(),
          note: z.string().trim().max(2000).default(""),
        })
        .parse(v);
      const old = h.candidates.find((c) => c.id === v.id);
      check(!v.id || old);
      check(
        h.jobs.some(
          (j) => j.id === data.job && (!j.closed || old?.job === data.job),
        ),
        "Select an open job.",
        400,
      );
      check(
        !old || old.job === data.job,
        "The application belongs to another job.",
        400,
      );
      check(
        !h.candidates.some(
          (c) => c.job === data.job && c.email === data.email && c !== old,
        ),
        "An application for this job already exists.",
        409,
      );
      if (data.source)
        check(
          !h.candidates.some(
            (c) => c !== old && c.job === data.job && c.source === data.source,
          ),
          "This file has already been imported for this job.",
          409,
        );
      const id = old?.id || uid();
      let filename = old?.filename || "";
      if (v.file) {
        const file = z.string().max(7000000).parse(v.file);
        filename = nonempty.parse(v.filename);
        check(
          /\.(pdf|docx|txt)$/i.test(filename) &&
            Buffer.from(file, "base64").length <= 5 * 1024 * 1024,
          "Use a PDF, DOCX or TXT up to 5 MB.",
          400,
        );
        await q(
          "INSERT INTO files VALUES(?,?,?) ON CONFLICT(org,id) DO UPDATE SET data=excluded.data",
          [org, id, file],
        );
      }
      if (old) Object.assign(old, data, { filename });
      else
        h.candidates.unshift({
          ...data,
          id,
          stage: "Applied",
          filename,
          added: now(),
        });
      log((old ? "Updated application · " : "Added candidate · ") + data.name);
      return { createdId: id };
    }
    case "hire.download": {
      const c = candidate(v.id);
      const [r] = await q("SELECT data FROM files WHERE org=? AND id=?", [
        org,
        c.id,
      ]);
      check(r && c.filename, "Original CV unavailable.", 404);
      log("Downloaded CV · " + c.name);
      return { download: { name: c.filename, data: r.data } };
    }
    case "hire.stage": {
      const c = candidate(v.id),
        stage = z.enum(stages).parse(v.stage);
      check(
        !["Hired", "Declined"].includes(stage) ||
          !h.meetings.some((m) => m.candidate === c.id && live(m)),
        "Close the open interviews before making a final decision.",
        409,
      );
      log(c.name + " · " + c.stage + " → " + stage);
      c.stage = stage;
      break;
    }
    case "hire.interviewer": {
      const t = z
        .object({
          person: nonempty,
          phone: z.string().trim().max(18),
          active: z.boolean(),
          consent: z.boolean(),
        })
        .parse(v);
      const p = person(t.person);
      check(p);
      check(
        (!t.phone && !t.consent) || phone.test(t.phone),
        "Use a country code and number, such as +12025550100.",
        400,
      );
      check(
        !t.phone ||
          !h.team.some((r) => r.person !== t.person && r.phone === t.phone),
        "Another interviewer uses this number.",
        409,
      );
      const old = h.team.find((r) => r.person === t.person);
      if (old) Object.assign(old, t);
      else h.team.push(t);
      log("Updated interviewer and SMS preference · " + p.name);
      break;
    }
    case "hire.meeting": {
      const old = v.id ? meeting(v.id) : null;
      const c = candidate(v.candidate);
      check(
        !old || (old.candidate === c.id && old.version === v.version),
        "This interview changed. Reopen it to edit the latest version.",
        409,
      );
      const attrs = z
        .object({
          round: nonempty,
          start: z.iso.datetime(),
          duration: z.coerce.number().int().min(10).max(240),
          place: z.string().trim().min(1).max(300),
          panel: z.array(nonempty).min(1).max(8),
          status: z.enum(statuses),
        })
        .parse(v);
      const m: Meeting = {
        ...attrs,
        panel: [...new Set(attrs.panel)],
        candidate: c.id,
        id: old?.id || uid(),
        version: (old?.version || 0) + 1,
        feedback: old?.feedback || [],
      };
      if (live(m)) {
        check(
          !["Hired", "Declined"].includes(c.stage),
          "Reopen this application before scheduling.",
          409,
        );
        check(
          m.panel.every(
            (id) =>
              person(id) && h.team.some((t) => t.person === id && t.active),
          ),
          "Select active interviewers.",
          400,
        );
        check(
          !h.meetings.some((other) => overlaps(m, other)),
          "An interviewer or the candidate already has an interview at this time.",
          409,
        );
        check(
          !w.leaves.some(
            (l) =>
              m.panel.includes(l.person) &&
              l.status === "Approved" &&
              l.start <= m.start.slice(0, 10) &&
              l.end >= m.start.slice(0, 10),
          ),
          "An interviewer is on approved leave that day.",
          409,
        );
        if (old && old.start !== m.start) m.status = "Rescheduled";
        if (["Applied", "Shortlisted"].includes(c.stage)) c.stage = "Interview";
      } else check(old, "Schedule an interview first.", 400);
      if (old) {
        for (const id of old.panel)
          if (!m.panel.includes(id))
            log("Removed from " + old.round + " · " + stamp(old.start), id);
        Object.assign(old, m);
      } else h.meetings.unshift(m);
      for (const id of m.panel)
        log(
          m.status +
            " · " +
            m.round +
            " with " +
            c.name +
            " · " +
            stamp(m.start),
          id,
        );
      return {
        createdId: m.id,
        message: "Interview saved. Panel notified in Insight.",
      };
    }
    case "hire.draft": {
      const m = meeting(v.meeting),
        old = h.messages.find((s) => s.id === v.id);
      check(
        !v.id || (old && old.status === "Draft" && old.meeting === m.id),
        "This message is no longer editable.",
        409,
      );
      check(
        m.version === v.version,
        "The interview changed. Open it again to update the message.",
        409,
      );
      const t = h.team.find(
        (t) => t.person === v.to && m.panel.includes(t.person),
      );
      check(t && person(t.person), "Choose a current panel member.", 400);
      const s: SMS = {
        id: old?.id || uid(),
        to: t.person,
        phone: t.phone,
        meeting: m.id,
        version: m.version,
        text: z.string().trim().min(1).max(640).parse(v.text),
        author: me.name,
        status: "Draft",
        at: now(),
      };
      if (old) Object.assign(old, s);
      else h.messages.unshift(s);
      log("Saved an SMS draft for " + person(t.person)!.name);
      return { createdId: s.id };
    }
    case "hire.discard": {
      const s = h.messages.find((s) => s.id === v.id);
      check(s?.status === "Draft");
      h.messages = h.messages.filter((a) => a !== s);
      log("Discarded an SMS draft");
      break;
    }
    case "hire.send":
    case "hire.refresh": {
      const s = h.messages.find((a) => a.id === v.id);
      check(s);
      if (action === "hire.refresh") {
        check(s.sid && !w.demo && smsReady(org));
        return { dispatch: { org, id: s.id, refresh: true } };
      }
      const m = meeting(s.meeting),
        t = h.team.find((t) => t.person === s.to);
      check(
        v.confirm === true &&
          s.status === "Draft" &&
          s.at === v.at &&
          s.text === v.text &&
          s.phone === v.phone,
        "This draft changed or was already sent. Review again.",
        409,
      );
      check(
        m.version === s.version && m.panel.includes(s.to),
        "The interview changed. Update the draft before sending.",
        409,
      );
      check(
        t?.active &&
          t.consent &&
          person(s.to) &&
          t.phone === s.phone &&
          phone.test(t.phone),
        "Check the interviewer’s availability, number and SMS consent.",
        409,
      );
      check(
        w.demo || smsReady(org),
        "SMS delivery is not configured for this workspace.",
        409,
      );
      check(
        !h.messages.some(
          (x) =>
            x !== s &&
            x.phone === s.phone &&
            x.text === s.text &&
            x.status !== "Draft" &&
            Date.parse(x.at) > Date.now() - 60000,
        ),
        "An identical message was submitted within the last minute.",
        409,
      );
      check(
        h.messages.filter(
          (x) =>
            x.status !== "Draft" && Date.parse(x.at) > Date.now() - 3600000,
        ).length < 100,
        "Hourly SMS limit reached.",
        429,
      );
      s.status = w.demo ? "Simulated" : "Sending";
      s.at = now();
      s.author = me.name;
      log(s.status + " SMS · " + person(s.to)!.name);
      return w.demo
        ? { message: "Simulation recorded. No SMS was sent." }
        : { dispatch: { org, id: s.id, refresh: false } };
    }
    default:
      throw new Fault("Unknown recruiting action.");
  }
  return {};
}

// A committed transition to Sending claims the draft before contacting the provider.
// Network timeouts are ambiguous and must never be retried automatically.
export async function dispatchSMS(job: JobRequest) {
  const { org, id, refresh } = job;
  const s = await transaction(async (q) => {
    const w = await read(q, org),
      s = w.hiring?.messages.find((m) => m.id === id);
    check(
      !w.demo &&
        smsReady(org) &&
        s &&
        (refresh ? !!s.sid : s.status === "Sending"),
    );
    return s;
  });
  let status = refresh ? s.status : "Unknown",
    error = "",
    sid = s.sid;
  try {
    const account = process.env.TWILIO_ACCOUNT_SID!;
    const r = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" +
        account +
        "/Messages" +
        (refresh ? "/" + s.sid : "") +
        ".json",
      {
        method: refresh ? "GET" : "POST",
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(account + ":" + process.env.TWILIO_AUTH_TOKEN).toString(
              "base64",
            ),
        },
        body: refresh
          ? undefined
          : new URLSearchParams({
              To: s.phone,
              From: process.env.TWILIO_FROM!,
              Body: s.text,
            }),
      },
    );
    const payload = await r.json();
    if (
      r.ok &&
      /^SM[0-9a-f]{32}$/i.test(payload.sid) &&
      typeof payload.status === "string"
    ) {
      sid = payload.sid;
      status = payload.status[0].toUpperCase() + payload.status.slice(1);
      if (payload.error_code) error = "Twilio error " + payload.error_code;
    } else {
      if (!refresh && r.status >= 400 && r.status < 500) status = "Failed";
      error = "Provider error " + (payload.code || r.status);
    }
  } catch {
    error = "No response. Check the provider log before sending again.";
  }
  return transaction(async (q) => {
    const w = await read(q, org),
      item = w.hiring?.messages.find((m) => m.id === id);
    check(item);
    if (item.status === s.status) {
      Object.assign(item, { status, error, sid });
      w.events.unshift({
        actor: "SMS delivery",
        text: "Interviewer SMS · " + status,
        at: now(),
      });
      await save(q, org, w);
    }
    return { message: error || "SMS · " + item.status };
  });
}
