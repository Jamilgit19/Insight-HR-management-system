"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  FolderOpen,
  GitFork,
  Mail,
  Plus,
  Upload,
} from "lucide-react";
import { add, available, bill, canLead, dateText, iso } from "@/lib/model";
import {
  Badge,
  Empty,
  Identity,
  PriceCards,
  useHR,
  values,
  Field,
  Submit,
  saveAs,
} from "./ui";
import { Tasks } from "./tasks";
import { HRCalendar } from "./calendar";
import { Recruiting } from "./recruiting";
import { Dashboard, Heading, People } from "./dashboard";
export function Pages() {
  const { page, w, admin, owner, open, me, active, today, go } = useHR();
  switch (page) {
    case "tasks":
      return <Tasks />;
    case "calendar":
      return <HRCalendar />;
    case "recruiting":
      return <Recruiting />;
    case "employees":
      return (
        <>
          <Heading
            actions={
              <>
                <button onClick={() => open("org")}>
                  <GitFork />
                  Org chart
                </button>
                {admin && (
                  <>
                    <button onClick={() => open("import")}>
                      <Upload />
                      Import
                    </button>
                    <button onClick={() => open("invite")}>
                      <Mail />
                      Invite
                    </button>
                    <button
                      className="primary"
                      onClick={() => open("employee")}
                    >
                      <Plus />
                      Add employee
                    </button>
                  </>
                )}
              </>
            }
          >
            Employees
          </Heading>
          <People />
        </>
      );
    case "leave":
      return <LeavePage />;
    case "onboarding":
      return <Onboarding />;
    case "attendance":
      return <Attendance />;
    case "performance":
      return <Performance />;
    case "documents":
      return <Documents />;
    case "settings":
      if (admin) return <Settings />;
      break;
    case "billing":
      if (owner) return <Billing />;
      break;
    case "integrations":
      if (admin)
        return (
          <>
            <Heading>Integrations</Heading>
            <div className="two">
              {[
                [
                  "Email delivery",
                  w.links.mail
                    ? "Resend is configured. New invitations and leave decisions trigger email."
                    : w.demo
                      ? "Email delivery is disabled for the demo."
                      : "Use private invitation links. Set RESEND_API_KEY and MAIL_FROM on the server to send email.",
                ],
                [
                  "Stripe billing",
                  w.links.payments
                    ? "Stripe Checkout and customer billing are connected."
                    : w.demo
                      ? "Plan changes here create sample invoices only."
                      : "Stripe requires a secret key and a webhook secret on the server.",
                ],
                [
                  "Spreadsheets",
                  "Import a CSV or Excel workbook with employee records and leave balances.",
                ],
                [
                  "Payroll export",
                  "Download attendance and leave data for your payroll provider.",
                ],
              ].map(([name, text], i) => (
                <section key={name} className="card pad">
                  <h3>{name}</h3>
                  <p>{text}</p>
                  {i >= 2 && (
                    <button onClick={() => open(i === 2 ? "import" : "export")}>
                      {i === 2 ? "Import file" : "Export report"}
                      <ArrowRight />
                    </button>
                  )}
                </section>
              ))}
            </div>
          </>
        );
      break;
    case "reports":
      if (admin) {
        const groups = [...new Set(active.map((p) => p.dept))]
          .map((d) => ({
            name: d,
            n: active.filter((p) => p.dept === d).length,
          }))
          .sort((a, b) => b.n - a.n);
        const milestones = active
          .flatMap((p) =>
            [p.birth, p.start].map((d, i) => {
              if (!d || (d === today && i)) return null;
              let next = today.slice(0, 4) + d.slice(4);
              if (next < today)
                next = Number(today.slice(0, 4)) + 1 + d.slice(4);
              return { next, p, kind: i ? "Work anniversary" : "Birthday" };
            }),
          )
          .filter((m) => !!m && m.next <= add(today, 30))
          .sort((a, b) => a!.next.localeCompare(b!.next));
        return (
          <>
            <Heading
              actions={
                <button className="primary" onClick={() => open("export")}>
                  <Download />
                  Export report
                </button>
              }
            >
              Reports
            </Heading>
            <div className="two">
              <section className="card pad">
                <h3>Headcount by department</h3>
                {groups.map((g) => (
                  <div key={g.name} className="progressRow">
                    <div className="between">
                      <span>{g.name}</span>
                      <strong>{g.n}</strong>
                    </div>
                    <progress max={groups[0].n} value={g.n} />
                  </div>
                ))}
              </section>
              <section className="card pad">
                <h3>Upcoming milestones</h3>
                {milestones.slice(0, 7).map((m, i) => (
                  <div key={i} className="listRow">
                    <Identity p={m!.p} sub={m!.kind} />
                    {dateText(m!.next)}
                  </div>
                ))}
                {!milestones.length && (
                  <Empty>
                    No birthdays or anniversaries in the next 30 days.
                  </Empty>
                )}
              </section>
            </div>
            <section className="card pad block">
              <h3>New joiners · Last 30 days</h3>
              {active
                .filter((p) => p.start <= today && p.start >= add(today, -29))
                .map((p) => (
                  <button
                    className="listRow"
                    key={p.id}
                    onClick={() => open("person", p.id)}
                  >
                    <Identity p={p} />
                    {dateText(p.start)}
                  </button>
                ))}
            </section>
          </>
        );
      }
      break;
    default:
      return <Dashboard />;
  }
  return (
    <Empty action="Return to dashboard" click={() => go("dashboard")}>
      This page requires additional access.
    </Empty>
  );
}
function LeavePage() {
  const { w, today, me, active, open, run, busy, admin } = useHR();
  const [tab, setTab] = useState("Requests"),
    [month, setMonth] = useState(today.slice(0, 7) + "-01"),
    [day, setDay] = useState(today);
  const pending = w.leaves.filter((l) => l.status === "Pending");
  const rows = [
    ...pending,
    ...w.leaves
      .filter((l) => l.status !== "Pending")
      .sort((a, b) => b.start.localeCompare(a.start)),
  ];
  const first = add(month, -new Date(month).getUTCDay());
  function navigate(n: number) {
    const d = new Date(month);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(iso(d));
    setDay(iso(d));
  }
  const at = (d: string) =>
    w.leaves.filter(
      (l) => l.start <= d && l.end >= d && l.status === "Approved",
    );
  return (
    <>
      <Heading
        actions={
          <>
            {admin && (
              <button onClick={() => open("holiday")}>Add holiday</button>
            )}
            <button className="primary" onClick={() => open("leave")}>
              <Plus />
              Request leave
            </button>
          </>
        }
      >
        Leave
      </Heading>
      <div className="balance">
        {w.policies.map((p) => (
          <section key={p.name} className="card pad">
            <small>{p.name}</small>
            <h2>
              {available(w, me, p.name, today)} <small>days available</small>
            </h2>
          </section>
        ))}
      </div>
      <div className="tabs">
        {["Requests", "Calendar", "Holidays"].map((s) => (
          <button
            key={s}
            className={tab === s ? "active" : ""}
            onClick={() => setTab(s)}
          >
            {s}
            {s === "Requests" && pending.length
              ? " (" + pending.length + ")"
              : ""}
          </button>
        ))}
      </div>
      {tab === "Requests" ? (
        <section className="card pad">
          <h3>Leave requests</h3>
          {!rows.length && (
            <Empty action="Request leave" click={() => open("leave")}>
              No time off requested yet.
            </Empty>
          )}
          {rows.map((l) => {
            const p = w.people.find((p) => p.id === l.person);
            if (!p) return null;
            const decide = (decision: string) =>
              run(
                "decision",
                { id: l.id, decision },
                "Leave request " + decision.toLowerCase(),
              );
            return (
              <div className="listRow leaveRow" key={l.id}>
                <Identity p={p} sub={l.type} />
                <div>
                  <strong>
                    {dateText(l.start)} – {dateText(l.end, true)}
                  </strong>
                  <small>
                    {l.days} working day{l.days !== 1 ? "s" : ""}
                    {l.note ? " · " + l.note : ""}
                  </small>
                </div>
                <Badge>{l.status}</Badge>
                <div className="actions">
                  {l.status === "Pending" && (
                    <>
                      {me.id === p.id && (
                        <button
                          disabled={busy}
                          onClick={() => decide("Canceled")}
                        >
                          Cancel
                        </button>
                      )}
                      {canLead(me, p) && (me !== p || me.role === "Owner") && (
                        <>
                          <button
                            disabled={busy}
                            onClick={() => decide("Declined")}
                          >
                            Decline
                          </button>
                          <button
                            className="approve"
                            disabled={busy}
                            onClick={() => decide("Approved")}
                          >
                            <Check />
                            Approve
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ) : tab === "Calendar" ? (
        <section className="card pad">
          <div className="between">
            <h3>
              {new Date(month).toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </h3>
            <div className="actions">
              <button aria-label="Previous month" onClick={() => navigate(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Next month" onClick={() => navigate(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="calendar">
            {"Sun Mon Tue Wed Thu Fri Sat".split(" ").map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: 42 }, (_, i) => add(first, i)).map((d) => (
              <button
                className={
                  day === d
                    ? "active"
                    : d.slice(5, 7) !== month.slice(5, 7)
                      ? "muted"
                      : ""
                }
                onClick={() => setDay(d)}
                key={d}
              >
                {Number(d.slice(8))}
                {at(d).length > 0 && <b>{at(d).length}</b>}
                {w.holidays.some((h) => h.date === d) && <i />}
              </button>
            ))}
          </div>
          <h3>{dateText(day, true)}</h3>
          {w.holidays
            .filter((h) => h.date === day)
            .map((h, i) => (
              <p key={i}>
                {h.name} · {h.location || "All locations"}
              </p>
            ))}
          {at(day).map((l) => {
            const p = active.find((p) => p.id === l.person);
            return p ? (
              <div key={l.id} className="listRow">
                <Identity p={p} />
                {l.type}
              </div>
            ) : null;
          })}
          {!at(day).length && <p>Nobody is on leave.</p>}
        </section>
      ) : (
        <section className="card pad">
          <h3>Company holidays</h3>
          {[...w.holidays]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((h, i) => (
              <div key={i} className="listRow">
                <div>
                  {h.name}
                  <small>{h.location || "All locations"}</small>
                </div>
                {dateText(h.date, true)}
              </div>
            ))}
          {!w.holidays.length && <Empty>No company holidays yet.</Empty>}
        </section>
      )}
    </>
  );
}
function Onboarding() {
  const { w, admin, open, me, run, active, busy } = useHR();
  const [tab, set] = useState("In progress");
  const rows = w.flows.filter(
    (f) =>
      active.some((p) => p.id === f.person) &&
      f.tasks.every((t) => t.done) === (tab === "Completed"),
  );
  return (
    <>
      <Heading
        actions={
          <>
            {admin && (
              <button onClick={() => open("template")}>Templates</button>
            )}
            {me.role !== "Employee" && (
              <button className="primary" onClick={() => open("flow")}>
                <Plus />
                Start checklist
              </button>
            )}
          </>
        }
      >
        Onboarding
      </Heading>
      <div className="tabs">
        {["In progress", "Completed"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => set(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="two">
        {rows.map((f) => {
          const p = w.people.find((p) => p.id === f.person)!;
          const n = f.tasks.filter((t) => t.done).length;
          return (
            <section className="card pad flow" key={f.id}>
              <div className="between">
                <Identity p={p} sub={f.kind} />
                <strong>
                  {n} / {f.tasks.length}
                </strong>
              </div>
              <progress value={n} max={f.tasks.length} />
              {f.tasks.map((t) => (
                <label key={t.id} className="checkline">
                  <input
                    type="checkbox"
                    checked={t.done}
                    disabled={busy || (!canLead(me, p) && me.id !== t.owner)}
                    onChange={(e) =>
                      run(
                        "task",
                        { flow: f.id, id: t.id, done: e.target.checked },
                        "Checklist updated",
                      )
                    }
                  />
                  <span>
                    {t.name}
                    <small>
                      {w.people.find((x) => x.id === t.owner)?.name} ·{" "}
                      {dateText(t.due)}
                    </small>
                  </span>
                </label>
              ))}
            </section>
          );
        })}
      </div>
      {!rows.length && <Empty>No {tab.toLowerCase()} checklists.</Empty>}
    </>
  );
}
export const hours = (s: { start: string; end?: string }, now: number) =>
  Math.max(
    0,
    ((s.end ? Date.parse(s.end) : now) - Date.parse(s.start)) / 3600000,
  );
function Attendance() {
  const { w, today, admin, me, run, busy, open } = useHR();
  const [date, set] = useState(today),
    [now, tick] = useState(Date.parse(w.now)),
    [scope, change] = useState("Team");
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const live = w.shifts.find((s) => s.person === me.id && !s.end),
    time = (d: string) => d.slice(11, 16);
  const rows = w.shifts.filter(
    (s) => s.start.startsWith(date) && (scope === "Team" || s.person === me.id),
  );
  return (
    <>
      <Heading
        actions={
          admin && (
            <button onClick={() => open("export")}>
              <Download />
              Export report
            </button>
          )
        }
      >
        Attendance
      </Heading>
      <section className="card pad between">
        <div>
          <small>My workday · UTC</small>
          <h2>
            {live
              ? new Date(hours(live, now) * 3600000).toISOString().slice(11, 19)
              : "Clocked out"}
          </h2>
          {live && <small>Started at {time(live.start)}</small>}
        </div>
        <button
          className="primary"
          disabled={busy}
          onClick={() => run("clock", {}, live ? "Clocked out" : "Clocked in")}
        >
          <Clock3 />
          {live ? "Clock out" : "Clock in"}
        </button>
      </section>
      <div className="between block">
        <h3>Timesheets</h3>
        <div className="actions">
          {me.role !== "Employee" && (
            <select
              aria-label="Scope"
              value={scope}
              onChange={(e) => change(e.target.value)}
            >
              <option>Team</option>
              <option>My hours</option>
            </select>
          )}
          <input
            aria-label="Date"
            type="date"
            value={date}
            max={today}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      </div>
      <section className="card pad scroll">
        <table>
          <thead>
            <tr>
              {["Employee", "Clock in", "Clock out", "Hours", "Over 8h"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const p = w.people.find((p) => p.id === s.person);
              return p ? (
                <tr key={s.id}>
                  <td>
                    <Identity p={p} />
                  </td>
                  <td>{time(s.start)}</td>
                  <td>{s.end ? time(s.end) : <Badge>Active</Badge>}</td>
                  <td>{hours(s, now).toFixed(2)}</td>
                  <td>{Math.max(0, hours(s, now) - 8).toFixed(2)}</td>
                </tr>
              ) : null;
            })}
          </tbody>
        </table>
        {!rows.length && <Empty>No entries on this date.</Empty>}
      </section>
    </>
  );
}
function Documents() {
  const { w, open } = useHR(),
    [folder, set] = useState("All documents");
  const rows = w.docs.filter(
    (d) => folder === "All documents" || folder === d.folder,
  );
  return (
    <>
      <Heading
        actions={
          <button className="primary" onClick={() => open("document")}>
            <Plus />
            Add document
          </button>
        }
      >
        Documents
      </Heading>
      <div className="tabs">
        {["All documents", ...new Set(w.docs.map((d) => d.folder))].map((t) => (
          <button
            className={t === folder ? "active" : ""}
            key={t}
            onClick={() => set(t)}
          >
            <FolderOpen />
            {t}
          </button>
        ))}
      </div>
      <section className="card pad">
        {rows.map((d) => (
          <button
            key={d.id}
            className="listRow"
            onClick={() => open("doc", d.id)}
          >
            <div className="identity">
              <span className="tile">
                <FileText />
              </span>
              <div>
                <strong>{d.name}</strong>
                <small>
                  {w.people.find((p) => p.id === d.person)?.name || "Company"} ·{" "}
                  {d.folder}
                  {d.expires ? " · Expires " + dateText(d.expires, true) : ""}
                </small>
              </div>
            </div>
            <div className="actions">
              {d.sign && <Badge>{d.signed ? "Signed" : "Pending"}</Badge>}
              <ChevronRight />
            </div>
          </button>
        ))}
        {!rows.length && (
          <Empty action="Add document" click={() => open("document")}>
            Keep company policies and personal files together.
          </Empty>
        )}
      </section>
    </>
  );
}
function Performance() {
  const { w, open } = useHR();
  return (
    <>
      <Heading
        actions={
          <button className="primary" onClick={() => open("goal")}>
            <Plus />
            Set goal
          </button>
        }
      >
        Performance
      </Heading>
      <div className="two">
        {w.goals.map((g) => (
          <section key={g.id} className="card pad flow">
            <Identity
              p={w.people.find((p) => p.id === g.person)!}
              sub={"Due " + dateText(g.due, true)}
            />
            <div className="between block">
              <h3>{g.name}</h3>
              <strong>{g.progress}%</strong>
            </div>
            <progress value={g.progress} max={100} />
            {g.rating > 0 && <small>Manager rating · {g.rating}/5</small>}
            {g.feedback && <p>{g.feedback}</p>}
            <button onClick={() => open("progress", g.id)}>
              Update goal
              <ArrowRight />
            </button>
          </section>
        ))}
      </div>
      {!w.goals.length && (
        <Empty action="Set goal" click={() => open("goal")}>
          Set your first performance goal.
        </Empty>
      )}
    </>
  );
}
function Settings() {
  const { w, owner, open, run, busy, today } = useHR();
  return (
    <>
      <Heading
        actions={
          owner && (
            <button onClick={() => open("backup")}>
              <Download />
              Export workspace
            </button>
          )
        }
      >
        Settings
      </Heading>
      <div className="two">
        <section className="card pad">
          <h3>Workspace</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = values(e.currentTarget);
              run(
                "company",
                { name: v.name, assistant: !!v.assistant },
                "Settings saved",
              );
            }}
          >
            <Field label="Company name" name="name" value={w.name} />
            <label className="checkline">
              <input
                name="assistant"
                type="checkbox"
                defaultChecked={w.assistant}
              />
              Enable policy search
            </label>
            <small>
              {
                w.queries.filter((q) => q.at.startsWith(today.slice(0, 7)))
                  .length
              }{" "}
              queries this month · Text documents only
            </small>
            <Submit busy={busy} />
          </form>
        </section>
        <section className="card pad">
          <div className="between">
            <h3>Leave policies</h3>
            <button onClick={() => open("policy")}>
              <Plus />
              Add
            </button>
          </div>
          {w.policies.map((p) => (
            <button
              className="listRow"
              key={p.name}
              onClick={() => open("policy", p.name)}
            >
              <div>
                {p.name}
                <small>
                  {p.days} days per year ·{" "}
                  {p.monthly ? "Monthly accrual" : "Up front"}
                </small>
              </div>
              <ChevronRight />
            </button>
          ))}
          <button onClick={() => open("holiday")}>Add holiday</button>
        </section>
      </div>
      <section className="card pad block">
        <h3>Activity log</h3>
        {w.events.map((e, i) => (
          <div key={i} className="listRow">
            <div>
              {e.text}
              <small>{e.actor}</small>
            </div>
            <small>
              {dateText(e.at, true)} · {e.at.slice(11, 16)} UTC
            </small>
          </div>
        ))}
        {!w.events.length && (
          <Empty>Workspace activity will appear here.</Empty>
        )}
      </section>
    </>
  );
}
function Billing() {
  const { w, today, active, open, run } = useHR(),
    [annual, set] = useState(w.annual);
  const expired = w.trial && w.trial <= today;
  const plan = expired ? "Start" : w.plan;
  return (
    <>
      <Heading
        actions={
          w.links.subscribed && (
            <button onClick={() => run("portal")}>Manage subscription</button>
          )
        }
      >
        Billing
      </Heading>
      <section className="card pad between">
        <div>
          <h3>
            {plan}
            {w.trial && !expired ? " trial" : ""} ·{" "}
            {active.filter((p) => !p.contractor).length} billable employees
          </h3>
          <small>
            {w.demo
              ? "Demo billing · No card will be charged."
              : w.trial && !expired
                ? "Free until " + dateText(w.trial, true)
                : "Your current plan"}
          </small>
        </div>
        <strong>
          {w.trial
            ? "$0"
            : "$" +
              bill(w, plan, w.annual) +
              " / " +
              (w.annual ? "year" : "month")}
        </strong>
      </section>
      <div className="tabs">
        <button className={!annual ? "active" : ""} onClick={() => set(false)}>
          Monthly
        </button>
        <button className={annual ? "active" : ""} onClick={() => set(true)}>
          Annually · 2 months free
        </button>
      </div>
      <PriceCards
        annual={annual}
        current={(!w.trial || expired) && annual === w.annual ? plan : ""}
        select={(p) => open("plan", p + (annual ? " annual" : ""))}
      />
      <section className="card pad block">
        <h3>Invoices</h3>
        {w.invoices.map((i) => (
          <div className="listRow" key={i.id}>
            <div>
              {i.plan}
              <small>{dateText(i.at, true)}</small>
            </div>
            {i.url ? (
              <a href={i.url}>View invoice</a>
            ) : (
              <button
                onClick={() =>
                  saveAs(
                    "sample-invoice.txt",
                    [
                      "Sample invoice · No payment made",
                      w.name,
                      i.id,
                      i.at,
                      i.plan,
                      "USD " + i.amount,
                    ].join("\n"),
                  )
                }
              >
                <Download />
                Sample · ${i.amount}
              </button>
            )}
          </div>
        ))}
        {!w.invoices.length && <Empty>No invoices yet.</Empty>}
      </section>
    </>
  );
}
