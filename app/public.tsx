"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  CirclePlay,
  Menu,
  X,
  UsersRound,
  Clock3,
  CalendarDays,
  Folders,
  UserRoundPlus,
  Target,
  Check,
  Plus,
} from "lucide-react";
import { api, Field, HR, Logo, PriceCards, Submit, values } from "./ui";
import { sample } from "@/lib/model";
import { Dashboard, Shell } from "./dashboard";
const features = [
  [
    "Employees",
    "Find the right person",
    "Search by name, job or department. Open a profile to see reporting lines and keep employee records up to date.",
    UsersRound,
    "employees",
  ],
  [
    "Onboarding",
    "Give every hire a clear first week",
    "Build a reusable checklist, assign each task to a teammate and track what’s left before day one.",
    UserRoundPlus,
    "onboarding",
  ],
  [
    "Leave",
    "See who’s away before you approve",
    "Review leave balances alongside requests. A shared calendar keeps everyone up to date.",
    CalendarDays,
    "leave",
  ],
  [
    "Attendance",
    "Keep a clear record of hours",
    "Clock in and out from a phone or laptop. Review hours and export timesheets for your team.",
    Clock3,
    "attendance",
  ],
  [
    "Documents",
    "Keep signed records together",
    "Share company policies, collect signatures and track expiry dates in one place.",
    Folders,
    "documents",
  ],
  [
    "Performance",
    "Make progress visible",
    "Set a goal together, track its progress and record feedback for the next conversation.",
    Target,
    "performance",
  ],
] as const;
function Preview({ today }: { today: string }) {
  const w = useMemo(
    () => ({
      ...sample(today),
      now: today,
      org: "preview",
      readAt: "",
      me: "p0",
      links: { mail: false, payments: false },
    }),
    [today],
  );
  const go = (page: string) => {
    location.href = "/demo/" + page;
  };
  const open = (name: string, id?: string) => {
    location.href = "/demo?open=" + name + (id ? "&id=" + id : "");
  };
  return (
    <div className="previewFrame">
      <div className="previewScale">
        <HR.Provider
          value={{
            w,
            today,
            me: w.people[0],
            active: w.people.filter((p) => !p.archived),
            admin: true,
            owner: true,
            page: "dashboard",
            go,
            open,
            close: () => {},
            modal: "",
            record: "",
            busy: false,
            run: async () => undefined,
            notify: () => {},
            preview: true,
          }}
        >
          <Shell>
            <Dashboard />
          </Shell>
        </HR.Provider>
      </div>
      <a
        href="/demo"
        className="launchPreview"
        aria-label="Open full dashboard"
      />
    </div>
  );
}
export function Home({ today }: { today: string }) {
  const [menu, setMenu] = useState(false),
    [annual, setAnnual] = useState(false),
    [drop, setDrop] = useState("");
  const [feature, setFeature] = useState(0);
  const [, title, body, Icon, link] = features[feature];
  return (
    <div className="site" onClick={() => drop && setDrop("")}>
      <header className="siteHeader">
        <Logo />
        <nav className={menu ? "open" : ""}>
          <div className="navSlot">
            <button
              className="plain"
              aria-expanded={drop === "features"}
              onClick={(e) => {
                e.stopPropagation();
                setDrop(drop === "features" ? "" : "features");
              }}
            >
              Features
              <ChevronDown />
            </button>
            {drop === "features" && (
              <div className="dropdown">
                {features.map(([name, , , I], i) => (
                  <a
                    href="#features"
                    key={name}
                    onClick={() => {
                      setFeature(i);
                      setMenu(false);
                    }}
                  >
                    <I />
                    {name}
                  </a>
                ))}
              </div>
            )}
          </div>
          <a href="#solutions" onClick={() => setMenu(false)}>
            Solutions
          </a>
          <a href="#pricing" onClick={() => setMenu(false)}>
            Pricing
          </a>
          <div className="navSlot">
            <button
              className="plain"
              onClick={(e) => {
                e.stopPropagation();
                setDrop(drop === "resources" ? "" : "resources");
              }}
            >
              Resources
              <ChevronDown />
            </button>
            {drop === "resources" && (
              <div className="dropdown">
                <a href="/demo">Interactive demo</a>
                <a href="/employees.csv">CSV template</a>
                <a href="#faq" onClick={() => setMenu(false)}>
                  FAQs
                </a>
              </div>
            )}
          </div>
        </nav>
        <div className="actions">
          <a href="/login">Log in</a>
          <a href="/signup" className="btn primary">
            Start free
            <ArrowUpRight />
          </a>
          <button
            className="mobile icon"
            onClick={() => setMenu(!menu)}
            aria-label="Toggle navigation"
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="hero">
        <div className="heroInner">
          <div className="pitch">
            <div>
              <div className="eyebrow">
                <i /> Modern HR for growing teams
              </div>
              <h1>
                People operations,
                <br />
                made <span>simple.</span>
              </h1>
            </div>
            <div className="intro">
              <p>
                Manage employees, time off, and onboarding in one place. Give
                your team more time for the work that matters.
              </p>
              <div className="actions">
                <a href="/signup" className="btn primary">
                  Start free trial
                  <ArrowRight />
                </a>
                <a className="demoLink" href="/demo">
                  <CirclePlay />
                  Explore live demo
                </a>
              </div>
              <small>
                Try the demo with 128 fictional employees. No signup required.
              </small>
            </div>
          </div>
          <Preview today={today} />
        </div>
      </section>
      <section className="below" id="features">
        <div className="kicker">Features</div>
        <h2>One workspace for your team.</h2>
        <div className="featureTabs">
          {features.map(([name, , , I], i) => (
            <button
              key={name}
              className={feature === i ? "active" : ""}
              onClick={() => setFeature(i)}
            >
              <I />
              {name}
            </button>
          ))}
        </div>
        <div className="featureBlock">
          <div>
            <h3>{title}</h3>
            <p>{body}</p>
            <a href={"/demo/" + link}>
              Explore {features[feature][0].toLowerCase()}
              <ArrowRight />
            </a>
          </div>
          <div className="productDetail">
            <Icon />
            <strong>{features[feature][0]}</strong>
            {[
              ["Search profiles", "View org chart", "Invite a teammate"],
              ["Sign agreement", "Set up equipment", "Meet the team"],
              ["Check your balance", "Request leave", "View team calendar"],
              ["Clock in", "Track hours", "Export timesheet"],
              ["Upload agreement", "Collect signature", "Check expiry date"],
              ["Set goals", "Update progress", "Review feedback"],
            ][feature].map((s) => (
              <span key={s}>
                <Check />
                {s}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="below migration" id="solutions">
        <div>
          <div className="kicker">Moving from spreadsheets</div>
          <h2>Bring your team with you.</h2>
          <p>
            Import employees and leave balances from a CSV or Excel file. Choose
            your leave policies, then invite your team with private links.
          </p>
        </div>
        <a className="btn" download href="/employees.csv">
          Download CSV template
          <ArrowRight />
        </a>
      </section>
      <section className="below" id="pricing">
        <div className="kicker">Pricing</div>
        <h2>Pay for active employees.</h2>
        <p>
          Try Scale free for 14 days. No card required. Archived employees and
          contractors are excluded.
        </p>
        <div className="tabs">
          <button
            onClick={() => setAnnual(false)}
            className={!annual ? "active" : ""}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={annual ? "active" : ""}
          >
            Annually · 2 months free
          </button>
        </div>
        <PriceCards annual={annual} />
      </section>
      <section className="below" id="faq">
        <h2>Common questions</h2>
        {[
          [
            "Can I try Insight without creating an account?",
            "Yes. Open the interactive demo to explore a fictional company. It’s separate from your own workspace.",
          ],
          [
            "What happens at the end of the trial?",
            "You move to Start. It includes up to 10 active employees. You can still access and export your records.",
          ],
          [
            "Does Insight run payroll?",
            "Insight tracks people, time and leave. Export your data for your payroll provider.",
          ],
          [
            "How does Enterprise work?",
            "Enterprise is planned for larger teams with custom requirements. It isn’t available for self-service purchase.",
          ],
          [
            "Where is my information stored?",
            "This preview stores your workspace on the server running Insight. Use fictional details for testing. The public demo never sends invitations or processes payments.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer>
        <Logo />
        <a href="#features">Features</a>
        <a href="#pricing">Pricing</a>
        <a href="/demo">Try the demo</a>
        <a href="/login">Log in</a>
      </footer>
    </div>
  );
}
export function Auth({ mode }: { mode: string }) {
  const login = mode === "login",
    join = mode === "join";
  const [needCode, setNeedCode] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [companies, setCompanies] = useState<{ id: string; name: string }[]>([]);
  return (
    <main className="auth">
      <div className="authBox">
        <Logo />
        <h1>
          {login
            ? "Welcome back"
            : join
              ? "Join your team"
              : "Create your workspace"}
        </h1>
        <p>
          {login
            ? "Sign in to your Insight workspace."
            : join
              ? "Choose a password now or set one later in your profile."
              : "Start a 14-day Scale trial. No card required."}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = values(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const r = await api(
                mode,
                join
                  ? { code: location.hash.slice(1), password: data.password }
                  : data,
              );
              if (r.needCode) {
                setNeedCode(true);
                setBusy(false);
              } else if (r.companies) {
                setCompanies(r.companies);
                setBusy(false);
              } else location.replace("/app");
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {!login && !join && (
            <>
              <Field label="Full name" name="name" autoFocus />
              <Field label="Company name" name="company" />
            </>
          )}
          {!join && (
            <Field
              label="Work email"
              name="email"
              type="email"
              autoFocus={login}
            />
          )}
          <Field
            label={join ? "Password (optional)" : "Password"}
            name="password"
            type="password"
            optional={join}
            placeholder="At least 10 characters"
          />
          {needCode && (
            <>
              <Field
                label="Authenticator code"
                name="otp"
                placeholder="Six digits or recovery code"
                autoFocus
              />
              <small>
                Using your recovery code turns off two-step verification.
              </small>
            </>
          )}
          {companies.length > 0 && (
            <label>
              Workspace
              <select name="org">
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <Submit
            busy={busy}
            label={
              login ? "Log in" : join ? "Accept invitation" : "Start free trial"
            }
          />
        </form>
        <p>
          {login ? "New to Insight? " : "Already have an account? "}
          <a href={login ? "/signup" : "/login"}>
            {login ? "Start free" : "Log in"}
          </a>
        </p>
        <a className="demoLink" href="/demo">
          <CirclePlay />
          Explore the demo
        </a>
      </div>
    </main>
  );
}
