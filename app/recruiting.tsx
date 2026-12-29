"use client";
import { DriveImport, CallList, Report } from "./screening";
import { FolderSync } from "lucide-react";
import { useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronRight,
  Download,
  FileText,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Settings2,
  UsersRound,
  BriefcaseBusiness,
  ArrowLeft,
  Clock3,
  Send,
  RotateCw,
} from "lucide-react";
import {
  live,
  matches,
  pattern,
  stages,
  stamp,
  type Candidate,
  type Job,
  type Meeting,
} from "@/lib/recruiting";
import { dateText } from "@/lib/model";
import { useHR, Badge, Empty, Identity, Avatar, saveAs } from "./ui";
import { Heading } from "./dashboard";

export function Recruiting() {
  const { w, admin, open } = useHR(),
    h = w.hiring!;
  const [tab, select] = useState(
    admin
      ? typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("view") === "calls"
        ? "Call list"
        : "Candidates"
      : "Interviews",
  );
  const [importing, showImport] = useState(false),
    [jobId, chooseJob] = useState("");
  const [reviewId, review] = useState("");
  const tabs = admin
    ? [
        "Candidates",
        "Call list",
        "Interviews",
        "Interviewers",
        "Jobs & keywords",
        "SMS center",
      ]
    : ["Interviews"];
  const primary =
    tab === "Candidates" || tab === "Call list"
      ? h.jobs.some((j) => !j.closed)
        ? ["Add candidate", "candidate"]
        : ["Create job", "job"]
      : tab === "Interviews"
        ? ["Schedule interview", "meeting"]
        : tab === "Interviewers"
          ? ["Add interviewer", "team"]
          : tab === "Jobs & keywords"
            ? ["Create job", "job"]
            : ["Write SMS", "compose"];
  return (
    <div className="recruit">
      <Heading
        actions={
          admin && (
            <>
              {(tab === "Candidates" || tab === "Call list") &&
                h.jobs.some((j) => !j.closed) && (
                  <button onClick={() => showImport(true)}>
                    <FolderSync />
                    Import folder
                  </button>
                )}
              {tab === "Candidates" && (
                <button onClick={() => select("Jobs & keywords")}>
                  <Settings2 />
                  CV keywords
                </button>
              )}
              <button
                className="primary"
                onClick={() => open("hire." + primary[1])}
              >
                {tab === "SMS center" ? <MessageSquareText /> : <Plus />}
                {primary[0]}
              </button>
            </>
          )
        }
      >
        {admin ? "Recruiting" : "My interviews"}
      </Heading>
      {admin && (
        <nav className="hireNav">
          {tabs.map((t) => (
            <button
              key={t}
              className={tab === t ? "chosen" : ""}
              onClick={() => {
                review("");
                select(t);
              }}
            >
              {t}
              {t === "Interviews" && (
                <span>{h.meetings.filter(live).length}</span>
              )}
            </button>
          ))}
        </nav>
      )}
      {importing && admin && (
        <DriveImport
          initial={jobId}
          close={() => showImport(false)}
          done={(j) => {
            chooseJob(j);
            showImport(false);
            select("Call list");
          }}
        />
      )}
      {tab === "Call list" && admin ? (
        <CallList
          key={jobId}
          initial={jobId}
          setJobId={chooseJob}
          review={(id) => {
            review(id);
            select("Candidates");
          }}
        />
      ) : tab === "Candidates" ? (
        <Candidates initial={reviewId} />
      ) : tab === "Interviews" ? (
        <Meetings />
      ) : tab === "Interviewers" ? (
        <Roster />
      ) : tab === "Jobs & keywords" ? (
        <Jobs />
      ) : (
        <Messages />
      )}
    </div>
  );
}
function Candidates({ initial }: { initial: string }) {
  const { w, open } = useHR(),
    h = w.hiring!;
  const [job, setJob] = useState(""),
    [stage, setStage] = useState(""),
    [q, search] = useState(""),
    [filter, restrict] = useState(false),
    [id, pick] = useState(initial);
  const role = (c: Candidate) => h.jobs.find((j) => j.id === c.job)!;
  const pool = h.candidates.filter(
    (c) =>
      (!job || c.job === job) &&
      (!stage || c.stage === stage) &&
      (!filter || matches(role(c), c.cv).complete) &&
      [c.name, c.email, role(c).title]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const selected = pool.find((c) => c.id === id) || pool[0];
  const upcoming = h.meetings
    .filter((m) => live(m) && m.start >= w.now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  return (
    <>
      <div className="hireStats card">
        {(
          [
            [UsersRound, "Applications", h.candidates.length, ""],
            [
              Check,
              "Shortlisted",
              h.candidates.filter((c) => c.stage === "Shortlisted").length,
              "Shortlisted",
            ],
            [
              BriefcaseBusiness,
              "Offers",
              h.candidates.filter((c) => c.stage === "Offer").length,
              "Offer",
            ],
          ] as const
        ).map(([Icon, label, n, v]) => (
          <button
            key={String(label)}
            className="plain"
            onClick={() => {
              setStage(String(v));
              search("");
              setJob("");
              restrict(false);
              pick("");
            }}
          >
            <span className="hireIcon">
              <Icon />
            </span>
            <div>
              <small>{String(label)}</small>
              <strong>{String(n)}</strong>
            </div>
          </button>
        ))}
        <button
          className="plain nextUp"
          onClick={() => open("hire.meeting", upcoming?.id)}
        >
          <span className="hireIcon">
            <CalendarDays />
          </span>
          <div>
            <small>
              {upcoming ? "Next scheduled interview" : "Interviews"}
            </small>
            <strong>
              {upcoming ? stamp(upcoming.start) : "Schedule interview"}
            </strong>
          </div>
          <ChevronRight />
        </button>
      </div>
      <div
        className={"candidateGrid " + (id && selected ? "focusCandidate" : "")}
      >
        <section className="card pool">
          <div className="poolHead">
            <div className="between">
              <h3>
                Candidates <small>{pool.length}</small>
              </h3>
              <label className="checkline">
                <input
                  type="checkbox"
                  checked={filter}
                  onChange={(e) => {
                    restrict(e.target.checked);
                    pick("");
                  }}
                />
                All required terms
              </label>
            </div>
            <label className="search">
              <Search />
              <input
                placeholder="Search candidates"
                aria-label="Search candidates"
                value={q}
                onChange={(e) => {
                  search(e.target.value);
                  pick("");
                }}
              />
            </label>
            <div className="actions">
              <select
                aria-label="Filter job"
                value={job}
                onChange={(e) => {
                  setJob(e.target.value);
                  pick("");
                }}
              >
                <option value="">All jobs</option>
                {h.jobs.map((j) => (
                  <option value={j.id} key={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter stage"
                value={stage}
                onChange={(e) => {
                  setStage(e.target.value);
                  pick("");
                }}
              >
                <option value="">All stages</option>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="poolRows">
            {pool.map((c) => {
              const j = role(c),
                m = matches(j, c.cv);
              return (
                <button
                  key={c.id}
                  className={
                    "listRow " + (selected?.id === c.id ? "current" : "")
                  }
                  onClick={() => pick(c.id)}
                >
                  <div className="identity">
                    <span
                      className={"monogram color" + (c.name.charCodeAt(0) % 4)}
                    >
                      {c.name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </span>
                    <div>
                      <strong>{c.name}</strong>
                      <small>{j.title}</small>
                    </div>
                  </div>
                  <div>
                    <Badge>{c.stage}</Badge>
                    <small>
                      {m.required.length}/{j.required.length} required
                    </small>
                  </div>
                </button>
              );
            })}
          </div>
          {!pool.length && (
            <Empty
              action={
                h.candidates.length
                  ? "Clear filters"
                  : h.jobs.length
                    ? "Add candidate"
                    : "Create job"
              }
              click={() => {
                if (h.candidates.length) {
                  search("");
                  setJob("");
                  setStage("");
                  restrict(false);
                } else open(h.jobs.length ? "hire.candidate" : "hire.job");
              }}
            >
              {h.candidates.length
                ? "No candidates match your filters."
                : "No applications yet."}
            </Empty>
          )}
        </section>
        <section className="card review">
          {selected ? (
            <>
              <button className="plain returnList" onClick={() => pick("")}>
                <ArrowLeft />
                All candidates
              </button>
              <Review key={selected.id} c={selected} j={role(selected)} />
            </>
          ) : (
            <Empty>Choose an application to review a CV.</Empty>
          )}
        </section>
      </div>
    </>
  );
}
function Review({ c, j }: { c: Candidate; j: Job }) {
  const { w, open, run, busy } = useHR(),
    m = matches(j, c.cv);
  const [term, focus] = useState("");
  const parts = term
    ? c.cv.split(new RegExp("(" + pattern(term).source + ")", "giu"))
    : [c.cv];
  return (
    <>
      <div className="between">
        <h2>{c.name}</h2>
        <button
          className="icon"
          aria-label="Edit candidate"
          onClick={() => open("hire.candidate", c.id)}
        >
          <Pencil />
        </button>
      </div>
      <small>
        {j.title} · Applied {dateText(c.added, true)}
      </small>
      <small>
        {c.email}
        {c.phone ? " · " + c.phone : ""}
      </small>
      <div className="reviewActions">
        <select
          aria-label="Candidate stage"
          value={c.stage}
          disabled={busy}
          onChange={(e) =>
            run(
              "hire.stage",
              { id: c.id, stage: e.target.value },
              "Stage updated",
            )
          }
        >
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {c.stage === "Applied" && (
          <button
            onClick={() =>
              run(
                "hire.stage",
                { id: c.id, stage: "Shortlisted" },
                "Candidate shortlisted",
              )
            }
            disabled={busy}
          >
            <Check />
            Shortlist
          </button>
        )}
        {!["Hired", "Declined"].includes(c.stage) && (
          <button
            className="primary"
            onClick={() => open("hire.schedule", c.id)}
          >
            <CalendarPlus />
            Schedule
          </button>
        )}
      </div>
      <Report text={c.cv} />
      <div className="between">
        <h3>CV keyword matches</h3>
        <button className="plain link" onClick={() => open("hire.job", j.id)}>
          <Settings2 />
          Settings
        </button>
      </div>
      {(["required", "preferred"] as const).map(
        (type) =>
          j[type].length > 0 && (
            <div key={type} className="termGroup">
              <small>
                {type === "required" ? "Required" : "Preferred"} ·{" "}
                {m[type].length} of {j[type].length} found
              </small>
              <div className="actions wrap">
                {j[type].map((t) => (
                  <button
                    key={t}
                    disabled={!m.found.includes(t)}
                    className={"term " + (term === t ? "emphasis" : "")}
                    title={
                      m.found.includes(t) ? "Highlight in CV" : "Not found"
                    }
                    onClick={() => focus(term === t ? "" : t)}
                  >
                    {m.found.includes(t) ? <Check /> : "−"}
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ),
      )}
      <small className="matchHint">
        Select a matched term to highlight it. A missing term may use different
        wording.
      </small>
      <div className="between">
        <h3 className="actions">
          <FileText />
          CV text
        </h3>
        {c.filename && (
          <button
            className="plain link"
            onClick={() => run("hire.download", { id: c.id })}
          >
            <Download />
            Original CV
          </button>
        )}
      </div>
      <div className="cvText">
        {parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}
      </div>
      {c.note && (
        <>
          <h3>Recruiter note</h3>
          <p>{c.note}</p>
        </>
      )}
      {w
        .hiring!.meetings.filter((a) => a.candidate === c.id)
        .map((a) => (
          <button
            key={a.id}
            className="listRow"
            onClick={() => open("hire.meeting", a.id)}
          >
            <div>
              {a.round}
              <small>{stamp(a.start)}</small>
            </div>
            <Badge>{a.status}</Badge>
          </button>
        ))}
    </>
  );
}
function Jobs() {
  const { w, open } = useHR(),
    h = w.hiring!;
  return (
    <div className="two">
      {h.jobs.map((j) => (
        <section key={j.id} className="card pad">
          <div className="between">
            <h3>{j.title}</h3>
            <Badge>{j.closed ? "Closed" : "Open"}</Badge>
          </div>
          <small>
            {h.candidates.filter((c) => c.job === j.id).length} applications
          </small>
          <p>
            <strong>Required</strong>
            <br />
            {j.required.join(" · ")}
          </p>
          <p>
            <strong>Preferred</strong>
            <br />
            {j.preferred.join(" · ") || "None"}
          </p>
          <button onClick={() => open("hire.job", j.id)}>
            <Settings2 />
            Edit keywords
          </button>
        </section>
      ))}
      {!h.jobs.length && (
        <Empty action="Create job" click={() => open("hire.job")}>
          Create a job to set up CV keywords.
        </Empty>
      )}
    </div>
  );
}
function Roster() {
  const { w, open } = useHR(),
    h = w.hiring!;
  return (
    <section className="card pad">
      <h3>Interview team</h3>
      <p>Add employees to the panel roster and manage their SMS preferences.</p>
      {h.team.map((t) => {
        const p = w.people.find((p) => p.id === t.person)!;
        return (
          <button
            key={p.id}
            className="listRow teamRow"
            onClick={() => open("hire.team", p.id)}
          >
            <Identity p={p} />
            <span>
              {t.phone || "No mobile number"}
              <small>{t.consent ? "SMS enabled" : "SMS off"}</small>
            </span>
            <span>
              {
                h.meetings.filter((m) => live(m) && m.panel.includes(p.id))
                  .length
              }{" "}
              scheduled
            </span>
            <Badge>
              {p.archived ? "Archived" : t.active ? "Active" : "Paused"}
            </Badge>
            <ChevronRight />
          </button>
        );
      })}
      {!h.team.length && (
        <Empty action="Add interviewer" click={() => open("hire.team")}>
          Your roster is empty.
        </Empty>
      )}
    </section>
  );
}
function calendar(m: Meeting, c: Candidate) {
  const fmt = (s: string) =>
    new Date(s).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const clean = (s: string) =>
    s.replace(/[\r\n]+/g, " ").replace(/[,;\\]/g, "\\$&");
  saveAs(
    "interview.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Insight HR//Interview//EN",
      "BEGIN:VEVENT",
      "UID:" + m.id + "@insight.local",
      "SEQUENCE:" + m.version,
      "DTSTAMP:" + fmt(new Date().toISOString()),
      "DTSTART:" + fmt(m.start),
      "DTEND:" +
        fmt(new Date(Date.parse(m.start) + 60000 * m.duration).toISOString()),
      "SUMMARY:" + clean(m.round + " · " + c.name),
      "LOCATION:" + clean(m.place),
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    "text/calendar",
  );
}
function Meetings() {
  const { w, admin, open, me } = useHR(),
    h = w.hiring!;
  const [filter, set] = useState("All interviews");
  const list = h.meetings
    .filter(
      (m) =>
        filter === "All interviews" ||
        (filter === "My panel"
          ? m.panel.includes(me.id)
          : filter === "Open"
            ? live(m)
            : !live(m)),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
  return (
    <>
      <div className="between block">
        <h3>Interview schedule</h3>
        <select
          className="hireFilter"
          aria-label="Interview filter"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          {["All interviews", "Open", "Closed", "My panel"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {list.map((m) => {
        const c = h.candidates.find((c) => c.id === m.candidate)!,
          j = h.jobs.find((j) => j.id === c.job)!;
        return (
          <section className="card pad block interview" key={m.id}>
            <div className="between wrap">
              <div>
                <h3>
                  {c.name} · {m.round}
                </h3>
                <small>{j.title}</small>
              </div>
              <Badge>{m.status}</Badge>
            </div>
            <p className="actions wrap">
              <Clock3 />
              {stamp(m.start)} · {m.duration} min · {m.place}
            </p>
            <div className="actions wrap">
              {m.panel.map((id) => {
                const p = w.people.find((p) => p.id === id);
                return (
                  <span className="actions" key={id}>
                    <Avatar p={p} size={26} />
                    {p?.name || "Archived"}
                  </span>
                );
              })}
            </div>
            {m.feedback.map((f) => (
              <p className="paper" key={f.person}>
                <strong>
                  {w.people.find((x) => x.id === f.person)?.name} · Feedback
                </strong>
                <br />
                {f.text}
              </p>
            ))}
            <div className="actions wrap">
              {admin && (
                <>
                  <button onClick={() => open("hire.meeting", m.id)}>
                    <Pencil />
                    Update status
                  </button>
                  <button onClick={() => open("hire.compose", m.id)}>
                    <MessageSquareText />
                    Write SMS
                  </button>
                </>
              )}
              {live(m) && (
                <button onClick={() => calendar(m, c)}>
                  <CalendarDays />
                  Add to calendar
                </button>
              )}
              {m.panel.includes(me.id) && m.status !== "Canceled" && (
                <button onClick={() => open("hire.feedback", m.id)}>
                  Feedback
                </button>
              )}
            </div>
          </section>
        );
      })}
      {!list.length && <Empty>No interviews in this view.</Empty>}
    </>
  );
}
function Messages() {
  const { w, open, run, busy } = useHR(),
    h = w.hiring!;
  const [filter, set] = useState("All messages");
  const list = h.messages.filter(
    (s) =>
      filter === "All messages" ||
      (filter === "Drafts"
        ? s.status === "Draft"
        : filter === "Needs attention"
          ? !!s.error || ["Failed", "Undelivered", "Unknown"].includes(s.status)
          : s.status !== "Draft"),
  );
  return (
    <>
      <div className="notice">
        {w.demo
          ? "Demo mode records simulated sends. No phone will receive a message."
          : w.links.sms
            ? "Twilio connected. Each SMS requires confirmation."
            : "Drafts are available. Configure Twilio for workspace " +
              w.org +
              " to send SMS."}
      </div>
      <div className="between block">
        <h3>Message history</h3>
        <select
          aria-label="Message filter"
          value={filter}
          className="hireFilter"
          onChange={(e) => set(e.target.value)}
        >
          {["All messages", "Drafts", "Submitted", "Needs attention"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
      </div>
      {list.map((s) => (
        <section key={s.id} className="card pad block">
          <div className="between">
            <h3>
              {w.people.find((p) => p.id === s.to)?.name} ·{" "}
              {s.phone || "No number"}
            </h3>
            <Badge>{s.status}</Badge>
          </div>
          <small>
            {s.author} · {stamp(s.at)}
          </small>
          <p className="paper">{s.text}</p>
          {s.error && <p className="error">{s.error}</p>}
          <div className="actions wrap">
            {s.status === "Draft" ? (
              <>
                <button onClick={() => open("hire.draft", s.id)}>
                  Edit draft
                </button>
                <button onClick={() => open("hire.discard", s.id)}>
                  Discard
                </button>
                <button onClick={() => open("hire.review", s.id)}>
                  <Send />
                  Review SMS
                </button>
              </>
            ) : (
              <>
                <button onClick={() => open("hire.compose", s.meeting)}>
                  New message
                </button>
                {s.sid && (
                  <button
                    disabled={busy}
                    onClick={() => run("hire.refresh", { id: s.id })}
                  >
                    <RotateCw />
                    Check delivery
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      ))}
      {!list.length && (
        <Empty action="Write SMS" click={() => open("hire.compose")}>
          No messages in this view.
        </Empty>
      )}
    </>
  );
}
