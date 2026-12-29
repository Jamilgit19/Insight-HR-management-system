import { add, type View, type CalendarEntry } from "@/lib/model";
export function local(d: Date) {
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export const monday = (date: string) =>
  add(date, -((new Date(date).getUTCDay() + 6) % 7));
export const stamp = (s: string) => local(new Date(s));
export const clock = (s: string) => stamp(s).slice(11);
export const day = (s: string) => stamp(s).slice(0, 10);
export type Slot = {
  id: string;
  title: string;
  kind: string;
  start: string;
  end: string;
  place: string;
  attendees: string[];
  taskId?: string;
  source?: string;
  sample?: boolean;
  all?: boolean;
  entry?: CalendarEntry;
};
export function collect(w: View, today: string) {
  const name = (id: string) =>
    w.people.find((p) => p.id === id)?.name || "Team member";
  const items: Slot[] = (w.schedule || []).map((entry) => ({
    ...entry,
    entry,
  }));
  for (const m of w.hiring?.meetings || []) {
    if (["Canceled", "No-show"].includes(m.status)) continue;
    const c = w.hiring?.candidates.find((c) => c.id === m.candidate);
    items.push({
      id: "int" + m.id,
      title: m.round + (c ? " · " + c.name : ""),
      kind: "Interview",
      start: m.start,
      end: new Date(Date.parse(m.start) + 60000 * m.duration).toISOString(),
      place: m.place,
      attendees: m.panel,
      source: "recruiting",
    });
  }
  function all(
    title: string,
    kind: string,
    start: string,
    end: string,
    source: string,
    person?: string,
    place = "",
    taskId?: string,
  ) {
    if (start && end)
      items.push({
        id: "day" + items.length,
        title,
        kind,
        start,
        end,
        source,
        attendees: person ? [person] : [],
        place,
        taskId,
        all: true,
      });
  }
  w.holidays.forEach((h) =>
    all(h.name, "Holiday", h.date, h.date, "leave", undefined, h.location),
  );
  w.leaves
    .filter((l) => l.status === "Approved")
    .forEach((l) =>
      all(
        name(l.person) + " · Time off",
        "Leave",
        l.start,
        l.end,
        "leave",
        l.person,
      ),
    );
  w.goals
    .filter((g) => g.progress < 100)
    .forEach((g) =>
      all(g.name, "Goal due", g.due, g.due, "performance", g.person),
    );
  w.board
    ?.filter((t) => !t.archived && t.phase !== "Done")
    .forEach((t) =>
      all(t.title, "Task due", t.due, t.due, "tasks", t.owner, "", t.id),
    );
  w.flows.forEach((f) =>
    f.tasks
      .filter((t) => !t.done)
      .forEach((t) =>
        all(
          t.name + " · " + name(f.person),
          "Task due",
          t.due,
          t.due,
          "onboarding",
          t.owner,
        ),
      ),
  );
  w.docs.forEach((d) =>
    all(d.name, "Document expiry", d.expires, d.expires, "documents", d.person),
  );
  if (w.demo) {
    const sample: [string, string, number, number, number][] = [
      ["Team priorities", "Team meeting", 0, 9, 60],
      ["New hire welcome", "Onboarding", 0, 10.5, 90],
      ["Manager training", "Training", 0, 14, 90],
      ["Hiring sync", "Team meeting", 1, 9.5, 60],
      ["Benefits Q&A", "Training", 1, 11, 60],
      ["Quarterly check-in", "Review", 1, 14, 90],
      ["Payroll sign-off", "Payroll", 1, 16, 60],
      ["Mentor session", "Onboarding", 2, 9, 90],
      ["People ops sync", "Team meeting", 2, 12, 60],
      ["Leadership lab", "Training", 2, 14.5, 90],
      ["Talent review", "Review", 3, 10, 90],
      ["Team lunch", "Company event", 3, 12.5, 60],
      ["Culture workshop", "Training", 3, 15, 90],
      ["Payroll review", "Payroll", 4, 9, 60],
      ["All hands", "Company event", 4, 11, 90],
      ["Week wrap-up", "Team meeting", 4, 15, 60],
      ["Weekly planning", "Team meeting", 7, 9, 60],
      ["Orientation", "Onboarding", 7, 11, 90],
      ["Goals workshop", "Training", 8, 10, 60],
      ["People review", "Review", 8, 13, 60],
    ];
    sample.forEach(([title, kind, n, h, len], i) => {
      const d = new Date(add(monday(today), n) + "T00:00");
      d.setMinutes(h * 60);
      items.push({
        id: "demo" + i,
        title,
        kind,
        start: d.toISOString(),
        end: new Date(+d + len * 60000).toISOString(),
        place: i % 2 ? "Studio 2" : "Conference room",
        attendees: w.people
          .filter((p) => !p.archived)
          .slice(i, i + 2 + (i % 3))
          .map((p) => p.id),
        sample: true,
      });
    });
  }
  return items.sort((a, b) => a.start.localeCompare(b.start));
}
export function layout(items: Slot[], date: string) {
  const minutes = (s: string) =>
    Number(clock(s).slice(0, 2)) * 60 + Number(clock(s).slice(3));
  const slots = items
    .filter((e) => !e.all && day(e.start) <= date && day(e.end) >= date)
    .map((e) => ({
      e,
      from: day(e.start) < date ? 0 : minutes(e.start),
      to: day(e.end) > date ? 1440 : minutes(e.end),
      lane: 0,
      count: 1,
    }))
    .filter((t) => t.to > t.from)
    .sort((a, b) => a.from - b.from);
  let group: typeof slots = [],
    ends: number[] = [];
  for (const t of slots) {
    if (ends.every((x) => x <= t.from)) {
      group = [];
      ends = [];
    }
    let pos = ends.findIndex((x) => x <= t.from);
    if (pos < 0) pos = ends.length;
    t.lane = pos;
    ends[pos] = Math.max(t.to, t.from + 24);
    group.push(t);
    for (const s of group) s.count = ends.length;
  }
  return slots;
}
