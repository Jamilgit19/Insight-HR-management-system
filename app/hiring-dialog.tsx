"use client";
import { useState, type ReactNode } from "react";
import { Dialog, Field, Select, Submit, useHR, values, Empty } from "./ui";
import { draftText, stamp, statuses, live } from "@/lib/recruiting";
import { add } from "@/lib/model";
import { encode, extract } from "./cv";
export function HiringDialog({ error }: { error: string }) {
  const { w, admin, record, modal, me, active, close, open, run, busy, today } =
    useHR();
  const h = w.hiring!,
    mode = modal.slice(5);
  const c = h.candidates.find((c) => c.id === record),
    job = h.jobs.find((j) => j.id === record),
    team = h.team.find((t) => t.person === record),
    draft = h.messages.find((s) => s.id === record);
  const meeting = h.meetings.find((m) => m.id === record);
  const [start, setStart] = useState(
    meeting?.start.slice(0, 16) || add(today, 1) + "T11:00",
  );
  const [duration, setDuration] = useState(String(meeting?.duration || 45));
  function availability(id: string) {
    const at = Date.parse(start + "Z");
    if (!Number.isFinite(at) || !Number(duration)) return "";
    if (
      w.leaves.some(
        (l) =>
          l.person === id &&
          l.status === "Approved" &&
          l.start <= start.slice(0, 10) &&
          l.end >= start.slice(0, 10),
      )
    )
      return "On leave";
    if (
      h.meetings.some(
        (m) =>
          m.id !== meeting?.id &&
          live(m) &&
          m.panel.includes(id) &&
          at < Date.parse(m.start) + m.duration * 60000 &&
          at + Number(duration) * 60000 > Date.parse(m.start),
      )
    )
      return "Busy";
    return "Available";
  }
  const [cv, setCV] = useState(c?.cv || ""),
    [file, setFile] = useState<File>(),
    [wait, setWait] = useState(false),
    [issue, report] = useState(""),
    [selected, select] = useState(
      draft?.meeting || meeting?.id || h.meetings[0]?.id,
    );
  const m = h.meetings.find((m) => m.id === selected),
    app = h.candidates.find((c) => c.id === m?.candidate);
  const [text, write] = useState(
      draft?.text || (m && app ? draftText(m, app) : ""),
    ),
    [template, choose] = useState("Status update");
  const person = (id: string) => w.people.find((p) => p.id === id);
  const box = (title: string, children: ReactNode, wide = false) => (
    <Dialog title={title} close={close} wide={wide}>
      {children}
      {(issue || error) && (
        <div className="error" role="alert">
          {issue || error}
        </div>
      )}
    </Dialog>
  );
  const form = (
    title: string,
    body: ReactNode,
    button: string,
    submit: (v: Record<string, string>, data: FormData) => unknown,
    wide = false,
    disabled = false,
  ) =>
    box(
      title,
      <form
        className="hireForm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (wait || busy) return;
          setWait(true);
          report("");
          try {
            await submit(
              values(e.currentTarget),
              new FormData(e.currentTarget),
            );
          } catch (err) {
            report((err as Error).message);
          } finally {
            setWait(false);
          }
        }}
      >
        {body}
        <div className="formFooter">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <Submit label={button} busy={busy || wait || disabled} />
        </div>
      </form>,
      wide,
    );
  const need = (title: string, details: string, label: string, name: string) =>
    box(
      title,
      <Empty action={label} click={() => open("hire." + name)}>
        {details}
      </Empty>,
    );
  if (mode === "feedback" && meeting)
    return form(
      "Interview feedback",
      <label>
        Observations
        <textarea
          name="text"
          rows={6}
          maxLength={2000}
          placeholder="Record job-related examples and follow-up questions."
          required
          defaultValue={meeting.feedback.find((f) => f.person === me.id)?.text}
        />
      </label>,
      "Save feedback",
      (v) => run("hire.feedback", { ...v, id: record }, "Feedback saved"),
    );
  if (!admin)
    return box(
      "Recruiting",
      <p>You can only access your assigned interviews.</p>,
    );
  if (mode === "job")
    return form(
      job ? "CV keyword settings" : "Create job",
      <>
        <Field label="Job title" name="title" value={job?.title} autoFocus />
        <label>
          Required keywords
          <textarea
            name="required"
            required
            rows={3}
            placeholder="React, TypeScript, CSS"
            defaultValue={job?.required.join(", ")}
          />
        </label>
        <label>
          Preferred keywords
          <textarea
            name="preferred"
            rows={2}
            placeholder="Next.js, Playwright"
            defaultValue={job?.preferred.join(", ")}
          />
        </label>
        <small>
          Separate job skills or phrases with commas. Matching ignores
          capitalization and uses whole terms. Changes update matches for every
          application to this job. Shortlisting stays manual.
        </small>
        {job && (
          <label className="checkline">
            <input type="checkbox" name="closed" defaultChecked={job.closed} />
            Close to new applications
          </label>
        )}
      </>,
      job ? "Save keywords" : "Create job",
      (v) =>
        run(
          "hire.job",
          { ...v, id: record, closed: !!v.closed },
          job ? "Keywords updated" : "Job created",
        ),
    );
  if (mode === "candidate") {
    const jobs = h.jobs.filter((j) => !j.closed || c?.job === j.id);
    if (!jobs.length)
      return need(
        "Add candidate",
        "Create an open job first.",
        "Create job",
        "job",
      );
    return form(
      c ? "Edit candidate" : "Add candidate",
      <>
        <div className="formGrid">
          <Field name="name" label="Candidate name" value={c?.name} />
          <Field name="email" label="Email" type="email" value={c?.email} />
          <Field
            name="phone"
            label="Phone (optional)"
            optional
            type="tel"
            value={c?.phone}
          />
        </div>
        {c ? (
          <strong>{h.jobs.find((j) => j.id === c.job)?.title}</strong>
        ) : (
          <Select
            name="job"
            label="Job opening"
            options={jobs.map((j) => [j.id, j.title])}
          />
        )}
        <label>
          {c?.filename
            ? "Replace " + c.filename
            : "Upload CV · PDF, DOCX or TXT up to 5 MB"}
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            disabled={wait}
            onChange={async (e) => {
              const input = e.target,
                f = input.files?.[0];
              setFile(undefined);
              report("");
              if (!f) return;
              setWait(true);
              try {
                const content = (await extract(f)).trim();
                if (!content || content.length > 50000)
                  throw Error(
                    "No usable text. Paste up to 50,000 characters instead.",
                  );
                setCV(content);
                setFile(f);
              } catch {
                input.value = "";
                report(
                  "Could not extract this CV. Use a text-based PDF, DOCX or TXT up to 5 MB, or paste the text. Scans require OCR.",
                );
              } finally {
                setWait(false);
              }
            }}
          />
        </label>
        <label>
          CV text
          <textarea
            name="cv"
            rows={7}
            value={cv}
            onChange={(e) => setCV(e.target.value)}
            required
            maxLength={50000}
            placeholder="Paste CV text or check the imported text here."
          />
        </label>
        <small>
          Review the text before saving. Keyword matches use this text. Uploaded
          originals are retained separately.
        </small>
        <label>
          Recruiter notes
          <textarea name="note" defaultValue={c?.note} maxLength={2000} />
        </label>
      </>,
      c ? "Save candidate" : "Add candidate",
      async (v) =>
        run(
          "hire.candidate",
          {
            ...v,
            id: record,
            job: c?.job || v.job,
            file: file ? await encode(file) : "",
            filename: file?.name,
          },
          "Application saved",
        ),
      true,
    );
  }
  if (mode === "team") {
    const list = active.filter((p) => !h.team.some((t) => t.person === p.id));
    if (!team && !list.length)
      return box(
        "Interviewers",
        <p>
          All employees are on your roster. Add new employees through the
          directory.
        </p>,
      );
    return form(
      team ? "Edit interviewer" : "Add interviewer",
      <>
        {team ? (
          <strong>{person(record)?.name}</strong>
        ) : (
          <Select
            label="Employee"
            name="person"
            options={list.map((p) => [p.id, p.name])}
          />
        )}
        <Field
          label="Mobile number with country code"
          name="phone"
          type="tel"
          optional
          value={team?.phone}
          placeholder="+12025550100"
        />
        <label className="checkline">
          <input
            type="checkbox"
            name="consent"
            defaultChecked={team?.consent}
          />
          This interviewer agreed to receive interview updates by SMS.
        </label>
        <label className="checkline">
          <input
            type="checkbox"
            name="active"
            defaultChecked={team?.active ?? true}
          />
          Available for new interviews
        </label>
        <small>
          Pausing stops new assignments and SMS. Existing appointments remain
          visible. Employees need a workspace invitation to access their
          interview schedule.
        </small>
      </>,
      "Save interviewer",
      (v) =>
        run(
          "hire.interviewer",
          {
            ...v,
            person: record || v.person,
            active: !!v.active,
            consent: !!v.consent,
          },
          "Interviewer saved",
        ),
    );
  }
  if (mode === "meeting" || mode === "schedule") {
    const old = mode === "meeting" ? meeting : undefined;
    const list = h.candidates.filter(
      (x) =>
        !["Hired", "Declined"].includes(x.stage) || old?.candidate === x.id,
    );
    if (!list.length)
      return need(
        "Schedule interview",
        "Add a candidate to an open job.",
        "Add candidate",
        "candidate",
      );
    const panel = h.team.filter(
      (t) =>
        (t.active && active.some((p) => p.id === t.person)) ||
        old?.panel.includes(t.person),
    );
    if (!panel.length)
      return need(
        "Schedule interview",
        "Add an interviewer to your roster first.",
        "Add interviewer",
        "team",
      );
    const chosen = old?.candidate || c?.id;
    return form(
      old ? "Update interview" : "Schedule interview",
      <>
        {chosen ? (
          <strong>{h.candidates.find((a) => a.id === chosen)?.name}</strong>
        ) : (
          <Select
            name="candidate"
            label="Candidate"
            options={list.map((a) => [
              a.id,
              a.name + " · " + h.jobs.find((j) => j.id === a.job)?.title,
            ])}
          />
        )}
        <div className="formGrid">
          <Field
            label="Round"
            name="round"
            value={old?.round || "First interview"}
          />
          {old ? (
            <Select
              name="status"
              label="Interview status"
              options={[...statuses]}
              value={old.status}
            />
          ) : (
            <label>
              Interview status
              <input value="Scheduled" readOnly />
            </label>
          )}
        </div>
        <div className="formGrid">
          <label>
            Start time (UTC)
            <input
              type="datetime-local"
              name="start"
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Duration in minutes
            <input
              type="number"
              name="duration"
              min={10}
              max={240}
              value={duration}
              required
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
        </div>
        <Field
          label="Location or video link"
          name="place"
          value={old?.place}
          placeholder="Meeting room or call URL"
        />
        <strong>Interview panel</strong>
        <div className="panelList">
          {panel.map((t) => (
            <label className="checkline" key={t.person}>
              <input
                type="checkbox"
                name="panel"
                value={t.person}
                defaultChecked={old?.panel.includes(t.person)}
              />
              {person(t.person)?.name}
              <span
                className={
                  t.active && availability(t.person) === "Available"
                    ? "free"
                    : "taken"
                }
              >
                {t.active ? availability(t.person) : "Paused"}
              </span>
            </label>
          ))}
        </div>
        <small>
          Saving notifies the assigned interviewers in Insight. You can review
          an SMS separately from the Interviews tab.
        </small>
      </>,
      old ? "Save status" : "Schedule interview",
      (v, d) => {
        const panel = d.getAll("panel");
        if (!panel.length) {
          report("Choose at least one interviewer.");
          return;
        }
        return run("hire.meeting", {
          ...v,
          id: old?.id,
          candidate: chosen || v.candidate,
          version: old?.version,
          status: v.status || "Scheduled",
          panel,
          start: new Date(v.start + "Z").toISOString(),
        });
      },
      true,
    );
  }
  if (mode === "discard")
    return form(
      "Discard SMS draft",
      <p>Remove this draft from the SMS center?</p>,
      "Discard draft",
      () => run("hire.discard", { id: record }, "Draft discarded"),
    );
  if (mode === "compose" || mode === "draft") {
    if (!m || !app)
      return need(
        "Write SMS",
        "Schedule an interview to choose a recipient.",
        "Schedule interview",
        "meeting",
      );
    const build = (id: string, kind: string) => {
      const item = h.meetings.find((t) => t.id === id)!;
      write(
        kind === "Custom"
          ? ""
          : draftText(
              item,
              h.candidates.find((a) => a.id === item.candidate)!,
              kind,
            ),
      );
    };
    return form(
      "Write SMS",
      <>
        {draft ? (
          <strong>
            {app.name} · {m.round}
          </strong>
        ) : (
          <Select
            name="meeting"
            label="Interview"
            value={selected}
            options={h.meetings.map((i) => [
              i.id,
              h.candidates.find((a) => a.id === i.candidate)?.name +
                " · " +
                i.round +
                " · " +
                i.status,
            ])}
            onChange={(s) => {
              select(s);
              build(s, template);
            }}
          />
        )}
        <small>
          {stamp(m.start)} · {m.status}
        </small>
        <Select
          key={m.id}
          name="to"
          label="Interviewer"
          value={draft?.to}
          options={m.panel.map((id) => {
            const t = h.team.find((t) => t.person === id);
            return [
              id,
              person(id)?.name +
                " · " +
                (t?.consent && t?.active ? t.phone : "SMS off"),
            ];
          })}
        />
        <Select
          label="Message template"
          name="template"
          value={draft ? "Custom" : template}
          options={["Status update", "Reminder", "Feedback request", "Custom"]}
          onChange={(k) => {
            choose(k);
            build(m.id, k);
          }}
        />
        <label>
          SMS text
          <textarea
            name="text"
            rows={5}
            required
            maxLength={640}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <small>
          {text.length}/640 characters · Avoid private CV details. Longer
          messages may use multiple SMS segments.
        </small>
        {draft && draft.version !== m.version && (
          <div className="notice">
            The interview has changed. Choose a new template or correct the text
            to match the latest details.
          </div>
        )}
        <label className="checkline">
          <input type="checkbox" name="saveOnly" />
          Save as draft without opening review
        </label>
      </>,
      "Save draft",
      async (v) => {
        const r = await run(
          "hire.draft",
          { meeting: m.id, to: v.to, version: m.version, id: draft?.id, text },
          v.saveOnly ? "Draft saved in SMS center" : "",
        );
        if (r?.createdId && !v.saveOnly) open("hire.review", r.createdId);
      },
    );
  }
  if (mode === "review" && draft && m && app) {
    const t = h.team.find((p) => p.person === draft.to);
    const problem =
      m.version !== draft.version
        ? "The schedule changed. Edit the draft before sending."
        : !t?.active ||
            !t.consent ||
            !t.phone ||
            t.phone !== draft.phone ||
            !active.some((p) => p.id === draft.to)
          ? "Check roster availability, number and SMS consent, then update the draft."
          : !w.demo && !w.links.sms
            ? "Connect Twilio for this workspace first. Your draft is saved."
            : "";
    return box(
      "Review SMS",
      <>
        <strong>
          {person(draft.to)?.name} · {draft.phone || "No number"}
        </strong>
        <small>
          {app.name} · {m.status} · {stamp(m.start)}
        </small>
        <p className="paper">{draft.text}</p>
        <div className="notice">
          {problem ||
            (w.demo
              ? "This is a simulation. No text will be sent."
              : "Confirm this message and recipient. Sending may incur a charge.")}
        </div>
        <div className="formFooter block">
          <button onClick={() => open("hire.draft", draft.id)}>
            Edit draft
          </button>
          <button
            className="primary"
            disabled={!!problem || busy || draft.status !== "Draft"}
            onClick={() =>
              run("hire.send", {
                id: draft.id,
                confirm: true,
                at: draft.at,
                text: draft.text,
                phone: draft.phone,
              })
            }
          >
            {w.demo ? "Simulate send" : "Send SMS"}
          </button>
        </div>
      </>,
    );
  }
  return box(
    "Recruiting",
    <p>Reopen this record to see the latest updates.</p>,
  );
}
