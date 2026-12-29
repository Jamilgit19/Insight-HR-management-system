"use client";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  X,
  Clock3,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import { add, dateText, eventKinds } from "@/lib/model";
import { Avatar, useHR } from "./ui";
import {
  collect,
  local,
  day,
  clock,
  monday,
  stamp,
  layout,
  type Slot,
} from "./calendar-data";

const tones: Record<string, string> = {
  "Team meeting": "blue",
  Training: "violet",
  Onboarding: "green",
  Review: "gold",
  Payroll: "green",
  "Company event": "blue",
  Interview: "gold",
};
const short = (d: string) =>
  new Date(d + "T12:00").toLocaleDateString("en-US", { weekday: "short" });
const range = (e: Slot) =>
  e.all ? "All day" : clock(e.start) + " – " + clock(e.end);
function Faces({ ids }: { ids: string[] }) {
  const { w } = useHR();
  return (
    <span className="hcFaces">
      {ids.slice(0, 4).map((id) => (
        <Avatar key={id} p={w.people.find((p) => p.id === id)} size={19} />
      ))}
      {ids.length > 4 && <span>+{ids.length - 4}</span>}
    </span>
  );
}
type Panel = { item?: Slot; list?: Slot[]; date?: string; draft?: string };
export function HRCalendar() {
  const { w, admin, close } = useHR();
  const [now, tick] = useState(() => new Date()),
    today = local(now).slice(0, 10);
  const [focus, setFocus] = useState(today),
    [mode, setMode] = useState(() =>
      window.innerWidth < 720
        ? 1
        : new Date(today).getUTCDay() % 6 === 0
          ? 7
          : 5,
    );
  const [filter, choose] = useState(""),
    [query, search] = useState(""),
    [panel, show] = useState<Panel>();
  const [back, reverse] = useState(false);
  useEffect(() => {
    const id = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  const start = mode === 1 ? focus : monday(focus),
    dates = Array.from({ length: mode }, (_, i) => add(start, i));
  const items = useMemo(() => collect(w, today), [w, today]);
  const visible = items.filter(
    (e) =>
      (!filter || e.kind === filter) &&
      [
        e.title,
        e.kind,
        e.place,
        ...e.attendees.map((id) => w.people.find((p) => p.id === id)?.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const upcoming = visible
    .filter((e) => !e.all && Date.parse(e.end) > +now)
    .slice(0, 4);
  const next = upcoming[0];
  const columns = dates.map((d) => layout(visible, d));
  const days = dates.map((d) =>
    visible.filter((e) => e.all && e.start <= d && e.end >= d),
  );
  const all = columns.flat();
  const first = Math.min(9, ...all.map((s) => Math.floor(s.from / 60))),
    last = Math.max(18, ...all.map((s) => Math.ceil(s.to / 60)));
  const hours = Array.from({ length: last - first }, (_, i) => i + first);
  const minute = now.getHours() * 60 + now.getMinutes();
  const create = (date: string, h: number) => {
    close();
    show({ draft: date + "T" + String(h).padStart(2, "0") + ":00" });
  };
  function jump(d: string) {
    reverse(d < focus);
    setFocus(d);
    if (mode === 5 && new Date(d).getUTCDay() % 6 === 0) setMode(7);
  }
  const move = (delta: number) =>
    jump(add(mode === 1 ? focus : start, delta * (mode === 1 ? 1 : 7)));
  const when = (e: Slot) => {
    const mins = Math.ceil((Date.parse(e.start) - +now) / 60000);
    return mins <= 0
      ? "In progress"
      : mins < 60
        ? "Starts in " + mins + " min"
        : day(e.start) === today
          ? "Today"
          : day(e.start) === add(today, 1)
            ? "Tomorrow"
            : short(day(e.start)) + ", " + dateText(day(e.start));
  };
  return (
    <section className="hc" aria-label="HR calendar">
      <div className="hcTop">
        <h1>Calendar</h1>
        <span>
          {Intl.DateTimeFormat()
            .resolvedOptions()
            .timeZone.replaceAll("_", " ")}
        </span>
        {admin && (
          <button className="hcNew" onClick={() => create(focus, 10)}>
            <Plus />
            New event
          </button>
        )}
      </div>
      {upcoming.length > 0 && (
        <div className="hcSoon">
          {upcoming.map((e, i) => (
            <button
              key={e.id}
              className={i === 0 ? "hcNext" : ""}
              onClick={() => show({ item: e })}
            >
              <strong>{e.title}</strong>
              <span>
                {dateText(day(e.start))} · {range(e)}
              </span>
              <span>
                <Clock3 />
                {when(e)}
                <ArrowUpRight />
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="hcTools">
        <label>
          <Search />
          <input
            type="search"
            aria-label="Search events"
            placeholder="Search events"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button onClick={() => jump(today)}>Today</button>
        <div className="hcRange">
          <button aria-label="Previous period" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <span aria-live="polite">
            {dateText(start)}
            {mode !== 1 ? " – " + dateText(dates[mode - 1]) : ""},{" "}
            {dates[mode - 1].slice(0, 4)}
            <input
              type="date"
              aria-label="Go to date"
              value={focus}
              onChange={(e) => {
                if (e.target.value) jump(e.target.value);
              }}
            />
          </span>
          <button aria-label="Next period" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
        <label className="hcSelect">
          <SlidersHorizontal />
          <select
            aria-label="Filter by event type"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All events</option>
            {[
              ...eventKinds,
              "Interview",
              "Leave",
              "Holiday",
              "Task due",
              "Goal due",
              "Document expiry",
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <select
          aria-label="Calendar view"
          value={mode}
          onChange={(e) => {
            const m = Number(e.target.value);
            if (m === 5 && new Date(focus).getUTCDay() % 6 === 0)
              setFocus(monday(focus));
            setMode(m);
          }}
        >
          <option value={5}>Work week</option>
          <option value={7}>Full week</option>
          <option value={1}>Day view</option>
        </select>
      </div>
      {!all.length && !days.some((d) => d.length > 0) && (
        <div className="hcEmpty">
          {filter || query
            ? "No matching events in this period."
            : "No events scheduled for this period."}{" "}
          {(filter || query) && (
            <button
              onClick={() => {
                choose("");
                search("");
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      <div className="hcScroll">
        <div
          className={"hcGrid " + (back ? "hcBack" : "")}
          key={start + mode + filter}
          style={{
            gridTemplateColumns: "58px repeat(" + mode + ",minmax(108px,1fr))",
          }}
        >
          <div className="hcAxis">
            <div className="hcDay">
              <CalendarDays />
            </div>
            <div className="hcAll">All day</div>
            {hours.map((h) => (
              <span key={h}>{String(h).padStart(2, "0")}:00</span>
            ))}
          </div>
          {dates.map((d, i) => (
            <div key={d} className={"hcCol " + (d === today ? "hcToday" : "")}>
              <button
                className="hcDay"
                onClick={() => {
                  setMode(1);
                  jump(d);
                }}
              >
                {short(d)} <b>{Number(d.slice(-2))}</b>
              </button>
              <button
                disabled={!days[i].length}
                className="hcAll"
                onClick={() => show({ list: days[i], date: d })}
              >
                <span>{days[i][0]?.title || "—"}</span>
                {days[i].length > 1 && <b>+{days[i].length - 1}</b>}
              </button>
              <div className="hcTimes">
                {hours.map((h) => (
                  <button
                    key={h}
                    className="hcHour"
                    disabled={!admin}
                    aria-label={"Add event " + d + " " + h + ":00"}
                    onClick={() => create(d, h)}
                  >
                    {admin && <Plus />}
                  </button>
                ))}
                {columns[i].map(({ e, from, to, lane, count }, j) => {
                  const height = Math.max(24, to - from) * 1.3 - 4;
                  return (
                    <button
                      key={e.id}
                      className={
                        "hcBlock " +
                        (e === next ? "upcoming" : tones[e.kind] || "blue")
                      }
                      style={{
                        height,
                        top: (from - first * 60) * 1.3 + 2,
                        left: "calc(" + (lane * 100) / count + "% + 3px)",
                        width: "calc(" + 100 / count + "% - 6px)",
                        animationDelay: i * 32 + j * 22 + "ms",
                      }}
                      title={e.title + " · " + range(e)}
                      onClick={() => show({ item: e })}
                    >
                      <strong>{e.title}</strong>
                      {height > 43 && <span>{range(e)}</span>}
                      {height > 64 && <Faces ids={e.attendees} />}
                    </button>
                  );
                })}
                {today === d && minute >= first * 60 && minute < last * 60 && (
                  <i
                    className="hcNow"
                    style={{ top: (minute - first * 60) * 1.3 }}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      {panel && (
        <EventPanel
          panel={panel}
          select={show}
          dismiss={() => {
            close();
            show(undefined);
          }}
        />
      )}
    </section>
  );
}
function EventPanel({
  panel,
  select,
  dismiss,
}: {
  panel: Panel;
  select: (p: Panel) => void;
  dismiss: () => void;
}) {
  const { admin, active, go, run, busy, error, w } = useHR();
  const ref = useRef<HTMLDialogElement>(null);
  const e = panel.item,
    entry = e?.entry;
  const [edit, setEdit] = useState(!!panel.draft),
    [confirm, ask] = useState(false);
  const [people, setPeople] = useState(entry?.attendees || []);
  const [term, find] = useState("");
  const [audience, restrict] = useState(!!people.length);
  const [problem, warn] = useState("");
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  async function save(form: FormData) {
    const start = new Date(String(form.get("start"))),
      end = new Date(String(form.get("end")));
    if (!(end > start) || +end - +start > 86400000)
      return warn("End must be after start and within 24 hours.");
    if (audience && !people.length)
      return warn("Select at least one employee.");
    const data = {
      ...Object.fromEntries(form),
      start: start.toISOString(),
      end: end.toISOString(),
      attendees: audience ? people : [],
      id: entry?.id,
    };
    warn("");
    if (await run("calendar.save", data, "Event saved")) dismiss();
  }
  const field = (s: string) => stamp(s);
  return (
    <dialog
      ref={ref}
      className="hcModal"
      aria-label="Calendar event"
      onCancel={dismiss}
    >
      <div className="hcTitle">
        <b>
          {edit
            ? entry
              ? "Edit event"
              : "New event"
            : e
              ? e.kind
              : dateText(panel.date!, true)}
        </b>
        <button aria-label="Close event" onClick={dismiss}>
          <X />
        </button>
      </div>
      {panel.list &&
        panel.list.map((item) => (
          <button
            className="hcRow"
            key={item.id}
            onClick={() => select({ item })}
          >
            {item.title}
            <span>{item.kind}</span>
          </button>
        ))}
      {edit ? (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            save(new FormData(ev.currentTarget));
          }}
        >
          <label>
            Event title
            <input
              name="title"
              required
              maxLength={160}
              defaultValue={entry?.title}
              placeholder="e.g. Leadership workshop"
            />
          </label>
          <label>
            Event type
            <select name="kind" defaultValue={entry?.kind}>
              {eventKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <div className="hcDates">
            <label>
              Starts
              <input
                name="start"
                type="datetime-local"
                required
                defaultValue={entry ? field(entry.start) : panel.draft}
              />
            </label>
            <label>
              Ends
              <input
                name="end"
                type="datetime-local"
                required
                defaultValue={
                  entry
                    ? field(entry.end)
                    : local(new Date(Date.parse(panel.draft!) + 3600000))
                }
              />
            </label>
          </div>
          <label>
            Location or meeting URL
            <input name="place" maxLength={500} defaultValue={entry?.place} />
          </label>
          <label>
            Visible to
            <select
              value={audience ? "staff" : "all"}
              onChange={(ev) => restrict(ev.target.value === "staff")}
            >
              <option value="all">Entire company</option>
              <option value="staff">Selected employees and admins</option>
            </select>
          </label>
          {audience && (
            <>
              <input
                placeholder="Find employees"
                aria-label="Find employees"
                value={term}
                onChange={(ev) => find(ev.target.value)}
              />
              <div className="hcRoster">
                {active
                  .filter((p) =>
                    p.name.toLowerCase().includes(term.toLowerCase()),
                  )
                  .map((p) => (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={people.includes(p.id)}
                        onChange={(ev) =>
                          setPeople(
                            ev.target.checked
                              ? [...people, p.id]
                              : people.filter((x) => x !== p.id),
                          )
                        }
                      />
                      {p.name}
                    </label>
                  ))}
              </div>
            </>
          )}
          <button disabled={busy} className="hcNew">
            Save event
          </button>
        </form>
      ) : (
        e && (
          <>
            <h2>{e.title}</h2>
            <p>
              <Clock3 />
              {dateText(e.all ? e.start : day(e.start), true)}
              {(e.all ? e.start !== e.end : day(e.start) !== day(e.end))
                ? " – " + dateText(e.all ? e.end : day(e.end), true)
                : ""}{" "}
              · {range(e)}
            </p>
            {e.place && (
              <p>
                <MapPin />
                {e.place}
              </p>
            )}
            {e.attendees.length > 0 ? (
              <p>
                <Faces ids={e.attendees} />
                {e.attendees
                  .map((id) => w.people.find((p) => p.id === id)?.name)
                  .filter(Boolean)
                  .join(", ")}
              </p>
            ) : (
              entry && <p>Entire company</p>
            )}
            {e.sample && <p>Demo event</p>}
            <div className="hcButtons">
              {/^https:\/\/[^\s]+$/i.test(e.place) && (
                <a href={e.place} target="_blank" rel="noopener noreferrer">
                  Join meeting ↗
                </a>
              )}
              {e.source && (
                <button
                  onClick={() => {
                    dismiss();
                    go(e.source!);
                    if (e.taskId)
                      history.replaceState(
                        {},
                        "",
                        location.pathname +
                          "?task=" +
                          encodeURIComponent(e.taskId),
                      );
                  }}
                >
                  Open {e.source}
                  <ArrowUpRight />
                </button>
              )}
              {entry && admin && (
                <>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (!confirm) return ask(true);
                      if (
                        await run(
                          "calendar.delete",
                          { id: entry.id },
                          "Event deleted",
                        )
                      )
                        dismiss();
                    }}
                  >
                    {confirm ? "Confirm delete" : "Delete"}
                  </button>
                  <button className="hcNew" onClick={() => setEdit(true)}>
                    Edit event
                  </button>
                </>
              )}
            </div>
          </>
        )
      )}
      {(problem || error) && <p role="alert">{problem || error}</p>}
    </dialog>
  );
}
