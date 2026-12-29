"use client";
import { useState, useRef, useEffect, type CSSProperties } from "react";
import {
  Archive,
  ArrowDownUp,
  BriefcaseBusiness,
  CalendarDays,
  CheckCheck,
  CircleAlert,
  Clock3,
  Columns3,
  FileCheck2,
  GraduationCap,
  HeartPulse,
  List,
  ListChecks,
  MessageSquare,
  Plus,
  Search,
  SlidersHorizontal,
  Target,
  Undo2,
  UserRoundMinus,
  UsersRound,
  Wallet,
  X,
  ClipboardList,
} from "lucide-react";
import { Avatar, useHR } from "./ui";
import { add, dateText } from "@/lib/model";
import {
  areas,
  phases,
  priorities,
  type WorkItem,
  type Phase,
} from "@/lib/board";

const colors = ["#8794a8", "#3888fa", "#eaa02e", "#9961e5", "#21aa79"];
const badges = [
  "#457cf2",
  "#0eac94",
  "#8854df",
  "#e56b94",
  "#427297",
  "#e7972d",
  "#f26941",
  "#7c6b64",
  "#596577",
];
const icons = [
  BriefcaseBusiness,
  GraduationCap,
  Wallet,
  HeartPulse,
  FileCheck2,
  Target,
  UsersRound,
  UserRoundMinus,
  ClipboardList,
];
const overdue = (t: WorkItem, d: string) => t.phase !== "Done" && t.due < d;
const percent = (t: WorkItem) =>
  t.phase === "Done"
    ? 100
    : t.steps.length
      ? Math.round(
          (100 * t.steps.filter((s) => s.done).length) / t.steps.length,
        )
      : 0;
const label = (d: string, today: string) =>
  d === today
    ? "Today"
    : d === add(today, 1)
      ? "Tomorrow"
      : dateText(d, d.slice(0, 4) !== today.slice(0, 4));
function Category({ area }: { area: WorkItem["area"] }) {
  const i = areas.indexOf(area),
    Icon = icons[i];
  return (
    <span className="tkArea">
      <i style={{ background: badges[i] }}>
        <Icon />
      </i>
      {area}
    </span>
  );
}
function Priority({ value }: { value: string }) {
  return <span className={"tkPriority " + value}>{value}</span>;
}
type Panel = { id?: string; phase: Phase };
export function Tasks() {
  const { admin, me, w, today, run, active, close, busy, go } = useHR();
  const [tab, setTab] = useState("All tasks"),
    [list, setList] = useState(() => window.innerWidth < 760),
    [query, search] = useState(""),
    [owner, assign] = useState(""),
    [area, group] = useState(""),
    [priority, rank] = useState(""),
    [sort, order] = useState("Due date"),
    [filters, expand] = useState(false),
    [panel, setPanel] = useState<Panel>(),
    [over, hover] = useState(""),
    [drag, hold] = useState(""),
    [undo, setUndo] = useState<WorkItem>();
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("task");
    if (id) {
      const found = w.board?.find((t) => t.id === id);
      if (found) setPanel({ id, phase: found.phase });
      history.replaceState({}, "", location.pathname);
    }
  }, []);
  const all = w.board || [],
    tasks = all.filter((t) => !t.archived),
    open = tasks.filter((t) => t.phase !== "Done"),
    done = tasks.length - open.length;
  const person = (id: string) => w.people.find((p) => p.id === id);
  const tabs = [
    "All tasks",
    "Open",
    "My tasks",
    "Due soon",
    "Overdue",
    "Done",
    ...(admin ? ["Archived"] : []),
  ];
  const results = all
    .filter(
      (t) =>
        t.archived === (tab === "Archived") &&
        (tab !== "Open" || t.phase !== "Done") &&
        (tab !== "My tasks" || me.id === t.owner) &&
        (tab !== "Due soon" ||
          (t.phase !== "Done" && t.due >= today && t.due <= add(today, 6))) &&
        (tab !== "Overdue" || overdue(t, today)) &&
        (tab !== "Done" || t.phase === "Done") &&
        (!owner || t.owner === owner) &&
        (!area || t.area === area) &&
        (!priority || t.priority === priority) &&
        [
          t.title,
          t.description,
          t.area,
          person(t.owner)?.name,
          t.phase,
          ...t.steps.map((s) => s.text),
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Priority"
        ? priorities.indexOf(a.priority) - priorities.indexOf(b.priority)
        : sort === "Recently updated"
          ? b.history[0].at.localeCompare(a.history[0].at)
          : a.due.localeCompare(b.due),
    );
  function display(p?: Panel) {
    close();
    setPanel(p);
    if (p) setUndo(undefined);
  }
  function reset() {
    search("");
    group("");
    assign("");
    rank("");
    setTab("All tasks");
  }
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(undefined), 8000);
    return () => clearTimeout(timer);
  }, [undo]);
  async function move(t: WorkItem, phase: Phase) {
    if (t.phase === phase || busy || t.archived) return;
    if (await run("board.move", { id: t.id, version: t.version, phase })) {
      setUndo(t);
      setNotice("Moved to " + phase);
      return true;
    }
  }
  const current = all.find((t) => t.id === panel?.id);
  const listMode = list || tab === "Archived";
  const stats = [
    {
      icon: ClipboardList,
      name: "Open tasks",
      value: open.length,
      hint: open.filter((t) => t.owner === me.id).length + " assigned to me",
      tab: "All tasks",
    },
    {
      icon: Clock3,
      name: "Due soon",
      value: open.filter((t) => t.due >= today && t.due <= add(today, 6))
        .length,
      hint: "Today and next 6 days",
      tab: "Due soon",
    },
    {
      icon: CircleAlert,
      name: "Overdue",
      value: open.filter((t) => overdue(t, today)).length,
      hint: "Past the due date",
      tab: "Overdue",
    },
    {
      icon: CheckCheck,
      name: "Completed",
      value: done,
      hint:
        (tasks.length ? Math.round((done / tasks.length) * 100) : 0) +
        "% of " +
        tasks.length +
        " tasks",
      tab: "Done",
    },
  ];
  function card(t: WorkItem) {
    const p = person(t.owner),
      checked = t.steps.filter((s) => s.done).length,
      comments = t.history.filter((h) => h.comment).length;
    return (
      <button
        type="button"
        key={t.id}
        className={"tkCard " + (drag === t.id ? "tkDragging" : "")}
        draggable={!listMode && !busy}
        onClick={() => display({ id: t.id, phase: t.phase })}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", t.id);
          hold(t.id);
        }}
        onDragEnd={() => {
          hold("");
          hover("");
        }}
      >
        <div className="tkMeta">
          <Category area={t.area} />
          <Priority value={t.priority} />
        </div>
        <strong>{t.title}</strong>
        {listMode && (
          <span className="tkStage">
            <i style={{ background: colors[phases.indexOf(t.phase)] }} />
            {t.phase}
          </span>
        )}
        <div className="tkProgress">
          <ListChecks />
          {checked}/{t.steps.length}
          <span>
            <i style={{ width: percent(t) + "%" }} />
          </span>
          {comments > 0 && (
            <>
              <MessageSquare />
              {comments}
            </>
          )}
        </div>
        <div className="tkBottom">
          <span className={overdue(t, today) ? "tkLate" : ""}>
            <CalendarDays />
            {label(t.due, today)}
          </span>
          <span title={p?.name} aria-label={p?.name}>
            {listMode && p?.name}
            <Avatar p={p} size={23} />
          </span>
        </div>
      </button>
    );
  }
  return (
    <section className="tk">
      <div className="heading">
        <div>
          <h1>Tasks</h1>
          <small>
            {admin
              ? "Track HR work across your team."
              : "Manage your assigned work."}
          </small>
        </div>
        <div className="actions">
          <button onClick={() => go("calendar")}>
            <CalendarDays />
            Calendar
          </button>
          {admin && (
            <button
              className="primary"
              onClick={() => display({ phase: "To do" })}
            >
              <Plus />
              New task
            </button>
          )}
        </div>
      </div>
      <div className="tkStats">
        {stats.map(({ icon: Icon, name, value, hint, tab: filter }) => (
          <button
            key={name}
            onClick={() => {
              reset();
              setTab(name === "Open tasks" ? "Open" : filter);
            }}
          >
            <span>
              <Icon />
              {name}
            </span>
            <strong className={name === "Overdue" && value ? "tkLate" : ""}>
              {value}
            </strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div className="tkToolbar">
        <div className="tkTabs">
          {tabs.map((s) => (
            <button key={s} aria-pressed={tab === s} onClick={() => setTab(s)}>
              {s === "Archived" ? <Archive /> : null}
              {s}
            </button>
          ))}
        </div>
        <label className="tkSearch">
          <Search />
          <input
            type="search"
            placeholder="Search tasks"
            aria-label="Search tasks"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button aria-expanded={filters} onClick={() => expand(!filters)}>
          <SlidersHorizontal />
          Filters{[area, owner, priority].filter(Boolean).length || ""}
        </button>
        <div className="tkTabs">
          <button
            aria-label="Board view"
            aria-pressed={!listMode}
            onClick={() => {
              setList(false);
              if (tab === "Archived") setTab("All tasks");
            }}
          >
            <Columns3 />
          </button>
          <button
            aria-label="List view"
            aria-pressed={listMode}
            onClick={() => setList(true)}
          >
            <List />
          </button>
        </div>
      </div>
      {filters && (
        <div className="tkFilters">
          <select
            aria-label="Filter category"
            value={area}
            onChange={(e) => group(e.target.value)}
          >
            <option value="">All categories</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          {admin && (
            <select
              aria-label="Filter assignee"
              value={owner}
              onChange={(e) => assign(e.target.value)}
            >
              <option value="">All assignees</option>
              {w.people
                .filter((p) => all.some((t) => t.owner === p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          )}
          <select
            aria-label="Filter priority"
            value={priority}
            onChange={(e) => rank(e.target.value)}
          >
            <option value="">All priorities</option>
            {priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <ArrowDownUp />
          <select
            value={sort}
            onChange={(e) => order(e.target.value)}
            aria-label="Sort tasks"
          >
            <option>Due date</option>
            <option>Priority</option>
            <option>Recently updated</option>
          </select>
          <button
            onClick={() => {
              reset();
              order("Due date");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {!results.length && (
        <div className="tkEmpty">
          {tasks.length ? "No tasks match this view." : "No active tasks."}
          <button onClick={reset}>Show all tasks</button>
        </div>
      )}
      {listMode ? (
        <div className="tkList">{results.map(card)}</div>
      ) : (
        <div className="tkBoard">
          {phases.map((phase, i) => {
            const col = results.filter((t) => t.phase === phase);
            return (
              <div
                key={phase}
                className={"tkLane " + (over === phase ? "tkOver" : "")}
                data-phase={phase}
                style={{ "--lane": colors[i] } as CSSProperties}
                onDragOver={(e) => {
                  if (drag) {
                    e.preventDefault();
                    hover(phase);
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                    hover("");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const t = results.find((t) => t.id === drag);
                  if (t) move(t, phase);
                  hover("");
                  hold("");
                }}
              >
                <div className="tkLaneHead">
                  <i />
                  {phase}
                  <span>{col.length}</span>
                  {admin && (
                    <button
                      aria-label={"Add task to " + phase}
                      onClick={() => display({ phase })}
                    >
                      <Plus />
                    </button>
                  )}
                </div>
                <div className="tkLine">
                  <span
                    style={{
                      width:
                        (results.length
                          ? (100 * col.length) / results.length
                          : 0) + "%",
                    }}
                  />
                </div>
                {col.map(card)}
                {admin && (
                  <button className="tkAdd" onClick={() => display({ phase })}>
                    <Plus />
                    Add task
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      {undo && (
        <div className="tkUndo" role="status">
          {notice}
          <button
            onClick={async () => {
              if (
                await run(
                  "board.move",
                  {
                    id: undo.id,
                    phase: undo.phase,
                    version: undo.version + 1,
                    ...(undo.phase === "Done"
                      ? {}
                      : { restoreSteps: undo.steps.map((s) => s.done) }),
                  },
                  "Move undone",
                )
              )
                setUndo(undefined);
            }}
          >
            <Undo2 />
            Undo
          </button>
        </div>
      )}
      {panel && (!panel.id || current) && (
        <TaskPanel
          task={current}
          phase={panel.phase}
          dismiss={() => display()}
          move={move}
          created={() => {
            reset();
            order("Recently updated");
          }}
        />
      )}
    </section>
  );
}
function TaskPanel({
  task: t,
  phase,
  dismiss,
  move,
  created,
}: {
  task?: WorkItem;
  phase: Phase;
  dismiss: () => void;
  move: (t: WorkItem, p: Phase) => Promise<boolean | undefined>;
  created: () => void;
}) {
  const { w, admin, busy, error, run, active, me, today } = useHR();
  const ref = useRef<HTMLDialogElement>(null);
  const [editing, edit] = useState(!t),
    [rev, version] = useState(t?.version),
    [confirm, ask] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const request = (action: string, data: Record<string, unknown> = {}) =>
    run("board." + action, { id: t?.id, version: t?.version, ...data });
  async function submit(form: FormData) {
    const steps = String(form.get("steps"))
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (
      await request(t ? "edit" : "create", {
        ...Object.fromEntries(form),
        phase,
        steps,
        version: rev,
      })
    ) {
      if (!t) created();
      dismiss();
    }
  }
  const owner = w.people.find((p) => p.id === t?.owner);
  return (
    <dialog
      ref={ref}
      className="tkPanel"
      onCancel={dismiss}
      aria-label="Task details"
    >
      <div className="tkPanelHead">
        <b>{editing ? (t ? "Edit task" : "New task") : "Task details"}</b>
        <button aria-label="Close task" onClick={dismiss}>
          <X />
        </button>
      </div>
      {editing ? (
        <form
          className="tkForm"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <label>
            Task title
            <input
              autoFocus
              required
              name="title"
              maxLength={140}
              defaultValue={t?.title}
              placeholder="What needs to be done?"
            />
          </label>
          <div>
            <label>
              Category
              <select name="area" defaultValue={t?.area || "General"}>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select name="priority" defaultValue={t?.priority || "Medium"}>
                {priorities.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Assignee
            <select name="owner" required defaultValue={t?.owner || me.id}>
              {owner?.archived && (
                <option value={owner.id} disabled>
                  {owner.name} (archived)
                </option>
              )}
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.dept}
                </option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <input
              required
              type="date"
              name="due"
              defaultValue={t?.due || today}
            />
          </label>
          <label>
            Description
            <textarea
              name="description"
              rows={4}
              maxLength={4000}
              defaultValue={t?.description}
            />
          </label>
          <label>
            Checklist · one step per line
            <textarea
              name="steps"
              rows={5}
              placeholder="Add up to 40 steps"
              defaultValue={t?.steps.map((s) => s.text).join("\n")}
            />
          </label>
          <button className="primary" disabled={busy}>
            {t ? "Save changes" : "Create task"}
          </button>
        </form>
      ) : (
        t && (
          <>
            <div className="tkMeta">
              <Category area={t.area} />
              <Priority value={t.priority} />
            </div>
            <h2>{t.title}</h2>
            <div className="tkInfo">
              <Avatar p={owner} size={26} />
              {owner?.name}
              <span className={overdue(t, today) ? "tkLate" : ""}>
                Due {dateText(t.due, true)}
              </span>
            </div>
            {t.description && <p>{t.description}</p>}
            {!t.archived && (
              <label>
                Status
                <select
                  aria-label="Task status"
                  disabled={busy}
                  value={t.phase}
                  onChange={async (e) => {
                    if (await move(t, e.target.value as Phase)) dismiss();
                  }}
                >
                  {phases.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
            )}
            {t.steps.length > 0 && (
              <>
                <h3>Checklist · {percent(t)}%</h3>
                {t.steps.map((s, i) => (
                  <label key={i} className="tkStep">
                    <input
                      type="checkbox"
                      checked={s.done}
                      disabled={busy || t.archived}
                      onChange={(e) =>
                        request("step", { index: i, done: e.target.checked })
                      }
                    />
                    {s.text}
                  </label>
                ))}
              </>
            )}
            {admin && (
              <div className="tkAdmin">
                {!t.archived && (
                  <button
                    onClick={() => {
                      version(t.version);
                      edit(true);
                    }}
                  >
                    Edit task
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm && !t.archived) return ask(true);
                    if (await request(t.archived ? "restore" : "archive"))
                      dismiss();
                  }}
                >
                  {t.archived
                    ? "Restore task"
                    : confirm
                      ? "Confirm archive"
                      : "Archive"}
                </button>
              </div>
            )}
            <h3>Activity</h3>
            {!t.archived && (
              <form
                className="tkComment"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  if (
                    await request("comment", {
                      text: new FormData(form).get("text"),
                    })
                  )
                    form.reset();
                }}
              >
                <input
                  required
                  name="text"
                  maxLength={2000}
                  aria-label="Comment"
                  placeholder="Write a comment"
                />
                <button disabled={busy}>Post</button>
              </form>
            )}
            {t.history.map((h, i) => {
              const p = w.people.find((p) => p.id === h.by);
              return (
                <div className="tkHistory" key={h.at + i}>
                  <Avatar p={p} size={26} />
                  <div>
                    <strong>{p?.name || "Team member"}</strong>
                    <small>{new Date(h.at).toLocaleString()}</small>
                    <p className={h.comment ? "tkNote" : ""}>{h.text}</p>
                  </div>
                </div>
              );
            })}
          </>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
