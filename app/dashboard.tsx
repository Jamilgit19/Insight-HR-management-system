"use client";
import { useMemo, useState, type ReactNode } from "react";
import {
  BriefcaseBusiness,
  ArrowUpRight,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Building2,
  CalendarDays,
  CalendarRange,
  ListChecks,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  CreditCard,
  Download,
  Ellipsis,
  FolderClosed,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Target,
  UserRoundPlus,
  UsersRound,
  X,
} from "lucide-react";
import { add, dateText, status, type Person } from "@/lib/model";
import { Avatar, Badge, Empty, Identity, Logo, useHR } from "./ui";
export const pages = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["employees", "Employees", UsersRound],
  ["onboarding", "Onboarding", UserRoundPlus],
  ["leave", "Leave", CalendarDays],
  ["tasks", "Tasks", ListChecks],
  ["calendar", "Calendar", CalendarRange],
  ["attendance", "Attendance", Clock3],
  ["documents", "Documents", FolderClosed],
  ["performance", "Performance", Target],
  ["recruiting", "Recruiting", BriefcaseBusiness],
  ["reports", "Reports", ChartNoAxesCombined],
  ["settings", "Settings", Settings2],
  ["billing", "Billing", CreditCard],
  ["integrations", "Integrations", SlidersHorizontal],
] as const;
export function Shell({ children }: { children: ReactNode }) {
  const { w, me, admin, owner, page, go, open, preview, today } = useHR();
  const [menu, setMenu] = useState(false);
  const route = (s: string) => {
    setMenu(false);
    go(s);
  };
  const show = (s: string) => {
    setMenu(false);
    open(s);
  };
  const hasNew =
    w.events.some((e) => e.at > w.readAt) ||
    w.docs.some(
      (d) =>
        !!d.expires &&
        d.expires <= add(today, 30) &&
        !w.readAt.startsWith(today),
    );
  const nav = (i: number, j: number) =>
    pages
      .slice(i, j)
      .filter(([id]) =>
        id === "billing"
          ? owner
          : ["settings", "integrations", "reports"].includes(id)
            ? admin
            : true,
      )
      .map(([id, label, Icon]) => (
        <button
          type="button"
          key={id}
          className={id === page ? "active" : ""}
          onClick={() => route(id)}
        >
          <Icon />
          {label}
          {id === page && <ChevronRight />}
        </button>
      ));
  return (
    <div
      className={
        "shell" + (menu ? " mobileOpen" : "") + (preview ? " embedded" : "")
      }
    >
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <aside>
        <div className="brandRow">
          <Logo />
          <button
            className="mobile icon"
            onClick={() => setMenu(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>
        <div className="sideLinks">
          <button className="finder" onClick={() => show("search")}>
            <Search />
            Search...<kbd>⌘ K</kbd>
          </button>
          <h5>Main</h5>
          {nav(0, 10)}
          {admin && (
            <>
              <h5>Manage</h5>
              {nav(10, pages.length)}
            </>
          )}
        </div>
        <div className="sideFoot">
          {w.assistant && (
            <button onClick={() => show("ask")}>
              <Sparkles />
              HR assistant
            </button>
          )}
          <button onClick={() => show("help")}>
            <CircleHelp />
            Help & support
          </button>
          <button className="account" onClick={() => show("account")}>
            <Identity p={me} sub={me.email} />
            <ChevronRight />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <button
            onClick={() => setMenu(true)}
            aria-label="Menu"
            className="icon mobile"
          >
            <Menu />
          </button>
          <button className="welcome plain" onClick={() => open("account")}>
            <span className="online">
              <Avatar p={me} size={40} />
            </span>
            <div>
              <strong>{me.name}</strong>
              <small>Welcome back</small>
            </div>
          </button>
          <div className="rightActions">
            {w.demo && !preview && (
              <button className="demoFlag" onClick={() => show("account")}>
                Demo workspace
              </button>
            )}
            <button className="plain company" onClick={() => open("company")}>
              <Building2 />
              {w.name}
              <ChevronDown />
            </button>
            <i />
            <button
              className="icon"
              aria-label="Search"
              onClick={() => open("search")}
            >
              <Search />
            </button>
            <button
              className="icon"
              aria-label="Notifications"
              onClick={() => open("notifications")}
            >
              <Bell />
              {hasNew && <b />}
            </button>
          </div>
        </header>
        <div className="mainBody" key={page}>
          {children}
        </div>
      </main>
      <nav className="bottomNav">
        {[
          ["dashboard", "Home", LayoutDashboard],
          ["employees", "People", UsersRound],
          ["leave", "Leave", CalendarDays],
          ["profile", "Profile", UsersRound],
        ].map(([id, label, Icon]) => (
          <button
            key={String(id)}
            className={id === page ? "selected" : ""}
            onClick={() =>
              id === "profile" ? show("account") : route(String(id))
            }
          >
            <Icon />
            {String(label)}
          </button>
        ))}
      </nav>
    </div>
  );
}
export function Heading({
  children,
  sub,
  actions,
}: {
  children: ReactNode;
  sub?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{children}</h1>
        {sub && <small>{sub}</small>}
      </div>
      <div className="actions">{actions}</div>
    </div>
  );
}
function line(points: number[], max: number) {
  const x = (i: number) => (i * 600) / (points.length - 1),
    y = (i: number) => 145 - (points[i] / max) * 132;
  return points
    .map((_, i) =>
      !i
        ? "M 0 " + y(0)
        : " C " +
          (x(i - 1) + x(1) * 0.45) +
          " " +
          y(i - 1) +
          ", " +
          (x(i) - x(1) * 0.45) +
          " " +
          y(i) +
          ", " +
          x(i) +
          " " +
          y(i),
    )
    .join("");
}
function Trend() {
  const { w, today } = useHR(),
    [range, setRange] = useState(30),
    [focus, setFocus] = useState<number | null>(null);
  const [metric, setMetric] = useState("Attendance");
  const vals = useMemo(() => {
    const logs = new Map<string, Set<string>>();
    w.shifts.forEach((s) => {
      const d = s.start.slice(0, 10);
      if (!logs.has(d)) logs.set(d, new Set());
      logs.get(d)!.add(s.person);
    });
    return Array.from({ length: range * 2 }, (_, i) => {
      const d = add(today, i - range * 2 + 1);
      return metric === "Attendance"
        ? logs.get(d)?.size || 0
        : w.people.filter(
            (p) => p.start <= d && (!p.archived || p.archived > d),
          ).length;
    });
  }, [w, today, metric, range]);
  const current = vals.slice(range),
    previous = vals.slice(0, range),
    max = Math.max(5, Math.ceil((Math.max(...vals) * 1.03) / 5) * 5),
    at = focus ?? current.indexOf(Math.max(...current));
  const dates = Array.from({ length: range }, (_, i) =>
      add(today, i - range + 1),
    ),
    point = (at / (range - 1)) * 100;
  return (
    <section className="card chart trend">
      <div className="chartHead">
        <label>
          <select
            aria-label="Chart metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            <option>Attendance</option>
            <option>Headcount</option>
          </select>
          <ChevronDown />
        </label>
        <div className="legend">
          <span>Previous period</span>
          <span>This period</span>
        </div>
        <label className="period">
          <select
            value={range}
            aria-label="Chart period"
            onChange={(e) => {
              setFocus(null);
              setRange(Number(e.target.value));
            }}
          >
            <option value="30">30 days</option>
            <option value="14">14 days</option>
            <option value="7">7 days</option>
          </select>
          <ChevronDown />
        </label>
      </div>
      <div
        className="plot"
        onMouseMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setFocus(
            Math.max(
              0,
              Math.min(
                range - 1,
                Math.round(((e.clientX - b.left) / b.width) * (range - 1)),
              ),
            ),
          );
        }}
        onMouseLeave={() => setFocus(null)}
      >
        <svg
          viewBox="0 0 600 145"
          preserveAspectRatio="none"
          role="img"
          aria-label={metric + " over the last " + range + " days"}
        >
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#ff671f" stopOpacity=".15" />
              <stop offset="1" stopColor="#ff9050" stopOpacity=".005" />
            </linearGradient>
          </defs>
          {[16, 48, 80, 112, 144].map((y) => (
            <path
              key={y}
              d={"M0 " + y + " H600"}
              stroke="#e2e5e9"
              strokeDasharray="4 5"
              strokeWidth=".85"
            />
          ))}
          <path
            className="seriesFill"
            d={line(current, max) + " L600 145 L0 145 Z"}
            fill="url(#fill)"
          />
          <path
            d={line(previous, max)}
            fill="none"
            stroke="#a4adbc"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <path
            className="currentSeries"

            d={line(current, max)}
            fill="none"
            stroke="#ff5b19"
            strokeWidth="2.4"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          className="marker"
          style={{
            left: point + "%",
            top: (1 - ((current[at] / max) * 132) / 145) * 100 + "%",
          }}
        >
          <b />
          {focus !== null && (
            <em
              style={
                point > 75
                  ? { right: 0 }
                  : point < 20
                    ? { left: 0 }
                    : { left: -35 }
              }
            >
              {dateText(dates[at])} · {current[at]}
            </em>
          )}
        </span>
      </div>
      <div className="axis">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i}>
            {dateText(dates[Math.round((i * (range - 1)) / 6)])}
          </span>
        ))}
      </div>
    </section>
  );
}
function TimeOff() {
  const { w, today, active, go } = useHR();
  const [index, hover] = useState<number | null>(null);
  const days = Array.from({ length: 14 }, (_, i) => add(today, i - 13)),
    counts = days.map(
      (day) =>
        w.leaves.filter(
          (l) => l.status === "Approved" && l.start <= day && l.end >= day,
        ).length,
    );
  const out = active.filter((p) => status(w, p, today) === "On leave");
  return (
    <section className="card chart timeOff">
      <div className="between">
        <h3>Leave overview</h3>
        <button
          aria-label="View leave"
          onClick={() => go("leave")}
          className="icon"
        >
          <ArrowUpRight />
        </button>
      </div>
      <div className="stack">
        {out.slice(0, 3).map((p) => (
          <Avatar key={p.id} p={p} size={25} />
        ))}
        <span>{out.length} on leave today</span>
      </div>
      <div className="bars" onMouseLeave={() => hover(null)}>
        {counts.map((n, i) => (
          <div
            key={i}
            onMouseEnter={() => hover(i)}
            style={{
              ["--order" as string]: i,
              height: Math.max(2, (n / Math.max(1, ...counts)) * 100) + "%",
              opacity: n ? 1 : 0.15,
            }}
          >
            {index === i && (
              <em>
                {dateText(days[i])} · {n}
              </em>
            )}
          </div>
        ))}
      </div>
      <div className="axis">
        {[0, 4, 9, 13].map((i) => (
          <span key={i}>{dateText(days[i])}</span>
        ))}
      </div>
    </section>
  );
}
export function Dashboard() {
  const { w, admin, me, open, go, active, today } = useHR();
  const added = active.filter(
    (p) => p.start >= add(today, -29) && p.start <= today,
  ).length;
  const out = active.filter((p) => status(w, p, today) === "On leave").length;
  const pending = w.leaves.filter((l) => l.status === "Pending").length;
  const onboarding = w.flows.filter(
    (f) =>
      f.kind === "Onboarding" &&
      f.tasks.some((t) => !t.done) &&
      active.some((p) => p.id === f.person),
  ).length;
  const metrics = [
    [
      "Total employees",
      active.length,
      "+" + added,
      "in 30 days",
      "employees",
      UsersRound,
    ],
    [
      "On leave today",
      out,
      Math.round((out / active.length) * 100) + "%",
      "of the team",
      "leave",
      CalendarDays,
    ],
    [
      "Pending approvals",
      pending,
      pending ? "Review" : "Clear",
      pending ? "leave requests" : "inbox",
      "leave",
      Clock3,
    ],
    [
      "Onboarding",
      onboarding,
      String(
        w.flows.reduce(
          (sum, f) => sum + f.tasks.filter((t) => t.done).length,
          0,
        ),
      ),
      "tasks completed",
      "onboarding",
      UserRoundPlus,
    ],
  ] as const;
  return (
    <>
      <Heading
        actions={
          <>
            {admin && (
              <button onClick={() => open("export")}>
                <Download />
                Export report
              </button>
            )}
            <button
              className="primary"
              onClick={() => open(admin ? "employee" : "leave")}
            >
              <Plus />
              {admin ? "Add employee" : "Request leave"}
            </button>
          </>
        }
      >
        Overview
      </Heading>
      {!w.demo && admin && active.length < 5 && (
        <section className="card pad between block">
          <div>
            <h3>Set up {w.name}</h3>
            <small>Bring in your team and review your leave policies.</small>
          </div>
          <div className="actions">
            <button onClick={() => open("import")}>Import people</button>
            <button onClick={() => go("settings")}>Review policies</button>
          </div>
        </section>
      )}
      <div className="charts">
        {admin || me.role === "Manager" ? (
          <Trend />
        ) : (
          <section className="card pad">
            <h3>My workday</h3>
            <p>Clock in, clock out and review your timesheets.</p>
            <button onClick={() => go("attendance")}>
              View attendance
              <ArrowRight />
            </button>
          </section>
        )}
        <TimeOff />
      </div>
      <div className="metrics">
        {metrics.map(([name, value, delta, sub, dest, Icon], i) => (
          <button key={name} className="card metric" onClick={() => go(dest)}>
            <span>
              {name}
              <Icon />
            </span>
            <strong>{value}</strong>
            <small>
              <b className={i === 0 || i === 3 ? "positive" : ""}>
                {i === 0 && <ArrowUpRight />}
                {delta}
              </b>
              {sub}
            </small>
          </button>
        ))}
      </div>
      <People compact />
    </>
  );
}
export function People({ compact = false }: { compact?: boolean }) {
  const { w, admin, go, open, today, active } = useHR();
  const [q, query] = useState(""),
    [department, dep] = useState(""),
    [filter, setFilter] = useState(""),
    [sort, setSort] = useState(""),
    [offset, setOffset] = useState(0);
  const rows = (filter === "Archived" ? w.people : active).filter(
    (p) =>
      (!filter || status(w, p, today) === filter) &&
      (!department || p.dept === department) &&
      [p.name, p.email, p.dept, p.job]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const get = (p: Person) =>
    sort.includes("Status")
      ? status(w, p, today)
      : sort.includes("Department")
        ? p.dept
        : sort.includes("Job")
          ? p.job
          : p.name;
  if (sort)
    rows.sort(
      (a, b) => get(a).localeCompare(get(b)) * (sort.startsWith("-") ? -1 : 1),
    );
  const start = offset >= rows.length ? 0 : offset;
  return (
    <section className="card people">
      {compact ? (
        <div className="between">
          <h3>Employee overview</h3>
          <button className="plain link" onClick={() => go("employees")}>
            View all <ArrowRight />
          </button>
        </div>
      ) : (
        <div className="filters">
          <label className="search">
            <Search />
            <input
              placeholder="Search employees"
              aria-label="Search employees"
              value={q}
              onChange={(e) => {
                query(e.target.value);
                setOffset(0);
              }}
            />
          </label>
          <select
            aria-label="Department"
            value={department}
            onChange={(e) => dep(e.target.value)}
          >
            <option value="">All departments</option>
            {[...new Set(w.people.map((p) => p.dept))].sort().map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Employee status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {[
              "Active",
              "Onboarding",
              "Offboarding",
              "On leave",
              ...(admin ? ["Archived"] : []),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Employee", "Job title", "Department", "Status"].map((c) => (
                <th key={c}>
                  <button onClick={() => setSort(sort === c ? "-" + c : c)}>
                    {c}
                    <ArrowUpDown />
                  </button>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.slice(start, start + (compact ? 5 : 12)).map((p) => (
              <tr key={p.id} onClick={() => open("person", p.id)}>
                <td>
                  <button className="plain">
                    <Identity p={p} sub={p.email} />
                  </button>
                </td>
                <td>{p.job}</td>
                <td>{p.dept}</td>
                <td>
                  <Badge>{status(w, p, today)}</Badge>
                </td>
                <td>
                  <button className="icon" aria-label={"Actions for " + p.name}>
                    <Ellipsis />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <Empty
          action="Clear filters"
          click={() => {
            dep("");
            setFilter("");
            query("");
          }}
        >
          No employees match these filters.
        </Empty>
      )}
      {!compact && (
        <div className="between pagination">
          <small>
            {rows.length ? start + 1 : 0}–{Math.min(rows.length, start + 12)} of{" "}
            {rows.length} employees
          </small>
          <div className="actions">
            <button
              aria-label="Previous page"
              disabled={!start}
              onClick={() => setOffset(start - 12)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next page"
              disabled={start + 12 >= rows.length}
              onClick={() => setOffset(start + 12)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
