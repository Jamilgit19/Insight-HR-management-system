import { hiring } from "./recruiting";
export const roles = ["Owner", "Admin", "Manager", "Employee"] as const;
export type Role = (typeof roles)[number];
export const plans = ["Start", "Growth", "Scale", "Enterprise"] as const;
export type Plan = (typeof plans)[number];
export type Person = {
  id: string;
  name: string;
  email: string;
  job: string;
  dept: string;
  role: Role;
  start: string;
  portrait?: string;
  phone?: string;
  emergency?: string;
  birth?: string;
  salary?: string;
  custom?: string;
  location?: string;
  manager?: string;
  archived?: string;
  contractor?: boolean;
  balance?: number;
  joined?: boolean;
};
export type Leave = {
  id: string;
  person: string;
  type: string;
  start: string;
  end: string;
  days: number;
  note: string;
  status: "Pending" | "Approved" | "Declined" | "Canceled";
};
export type Policy = { name: string; days: number; monthly: boolean };
export type Flow = { id: string; person: string; kind: string; tasks: Task[] };
export type Task = {
  id: string;
  name: string;
  owner: string;
  due: string;
  done: boolean;
};
export type Doc = {
  id: string;
  name: string;
  folder: string;
  person: string;
  body?: string;
  filename?: string;
  size: number;
  expires: string;
  sign: boolean;
  signed?: string;
  signedAt?: string;
  created: string;
};
export type Goal = {
  id: string;
  person: string;
  name: string;
  due: string;
  progress: number;
  feedback: string;
  rating: number;
};
export const eventKinds = [
  "Team meeting",
  "Training",
  "Onboarding",
  "Review",
  "Payroll",
  "Company event",
] as const;
export type CalendarEntry = {
  id: string;
  title: string;
  kind: (typeof eventKinds)[number];
  start: string;
  end: string;
  place: string;
  attendees: string[];
};
export type Workspace = {
  board?: import("./board").WorkItem[];
  schedule?: CalendarEntry[];
  hiring?: import("./recruiting").Hiring;
  name: string;
  demo: boolean;
  created: string;
  plan: Plan;
  annual: boolean;
  trial: string;
  people: Person[];
  leaves: Leave[];
  policies: Policy[];
  holidays: { date: string; name: string; location: string }[];
  flows: Flow[];
  templates: { kind: string; items: string[] }[];
  docs: Doc[];
  shifts: { id: string; person: string; start: string; end?: string }[];
  goals: Goal[];
  events: { at: string; actor: string; text: string; person?: string }[];
  invoices: {
    id: string;
    at: string;
    plan: string;
    amount: number;
    url?: string;
  }[];
  customer?: string;
  subscription?: string;
  assistant: boolean;
  queries: { at: string; person: string; question: string; answer: string }[];
};
export type View = Workspace & {
  factor?: boolean;
  hasPassword?: boolean;
  me: string;
  now: string;
  readAt: string;
  links: {
    sms?: boolean;
    drive?: boolean;
    subscribed?: boolean;
    mail: boolean;
    payments: boolean;
  };
  org: string;
};
export function iso(d: Date | string | number = Date.now()) {
  return new Date(d).toISOString().slice(0, 10);
}
export function add(date: string, n: number) {
  return iso(Date.parse(date) + n * 86400000);
}
export function dateText(s: string, year = false) {
  return s
    ? new Date(s.slice(0, 10) + "T12:00Z").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: year ? "numeric" : undefined,
        timeZone: "UTC",
      })
    : "—";
}
export function bill(w: Workspace, plan: Plan, annual = false) {
  const qty = w.people.filter((p) => !p.archived && !p.contractor).length;
  return (
    (plan === "Start"
      ? 0
      : plan === "Growth"
        ? Math.max(59, qty * 6)
        : plan === "Scale"
          ? Math.max(149, qty * 12)
          : Math.max(500, qty * 18)) * (annual ? 10 : 1)
  );
}
export function leaveDays(w: Workspace, p: Person, start: string, end: string) {
  let days = 0;
  for (let d = start; d <= end; d = add(d, 1))
    if (
      ![0, 6].includes(new Date(d).getUTCDay()) &&
      !w.holidays.some(
        (h) => h.date === d && (!h.location || h.location === p.location),
      )
    )
      days++;
  return days;
}
export function available(
  w: Workspace,
  p: Person,
  type: string,
  when: string,
  except = "",
) {
  const policy = w.policies.find((a) => a.name === type);
  if (!policy) return 0;
  const yearly =
    (type === "Annual leave" ? p.balance : undefined) ?? policy.days;
  const allowance = policy.monthly
    ? Math.floor((yearly * (new Date(when).getUTCMonth() + 1)) / 12)
    : yearly;
  return (
    allowance -
    w.leaves
      .filter(
        (l) =>
          l.person === p.id &&
          l.type === type &&
          l.start.slice(0, 4) === when.slice(0, 4) &&
          ["Approved", "Pending"].includes(l.status) &&
          l.id !== except,
      )
      .reduce((n, l) => n + l.days, 0)
  );
}
export function status(w: Workspace, p: Person, today: string) {
  if (p.archived) return "Archived";
  if (
    w.leaves.some(
      (l) =>
        l.person === p.id &&
        l.status === "Approved" &&
        l.start <= today &&
        l.end >= today,
    )
  )
    return "On leave";
  return (
    w.flows.find((f) => f.person === p.id && f.tasks.some((t) => !t.done))
      ?.kind || "Active"
  );
}
export function canLead(me: Person, p: Person) {
  return (
    me.role === "Owner" ||
    me.role === "Admin" ||
    (me.role === "Manager" && p.manager === me.id)
  );
}
export function makeWorkspace(
  name: string,
  owner: Person,
  today = iso(),
): Workspace {
  return {
    name,
    created: today,
    plan: "Scale",
    annual: false,
    trial: add(today, 14),
    demo: false,
    people: [owner],
    leaves: [],
    holidays: [],
    policies: [
      { name: "Annual leave", days: 20, monthly: false },
      { name: "Sick leave", days: 10, monthly: false },
      { name: "Personal leave", days: 5, monthly: false },
    ],
    flows: [],
    templates: [
      {
        kind: "Onboarding",
        items: [
          "Sign the employment agreement",
          "Set up accounts and equipment",
          "Meet your team",
          "Complete orientation",
        ],
      },
      {
        kind: "Offboarding",
        items: [
          "Schedule an exit conversation",
          "Hand over projects",
          "Return equipment",
          "Close account access",
        ],
      },
    ],
    docs: [],
    shifts: [],
    goals: [],
    events: [],
    invoices: [],
    assistant: true,
    queries: [],
  };
}
const names = [
  "Olivia Bennett",
  "James Wilson",
  "Sophia Chen",
  "Ethan Howard",
  "Ava Thompson",
  "Noah Davis",
  "Amelia Nelson",
  "Liam Martin",
  "Isabella Jones",
  "Lucas Roberts",
  "Ella Rivera",
  "Kai Anderson",
  "Mia Kim",
  "Oscar Brooks",
  "Sarah Malik",
  "Finn Lewis",
];
const portraits = [
  "women44",
  "men32",
  "women47",
  "men11",
  "women68",
  "men52",
  "women79",
  "men75",
  "women26",
  "men46",
  "women63",
  "men86",
  "women65",
  "men22",
  "women49",
  "men91",
];
const first =
  "Hannah Oliver Leah Aiden Ezra Alice Maya Nathan Zain Grace Chloe Leo Theo Aaron Anna Emilia Sara Victor Anika Violet Felix Rosa Owen Lina Ethan Julian Marcus Nora Tom Layla Adam Marie".split(
    " ",
  );
const last =
  "Carter Hassan King Cooper Nakamura Reed Patel Castro Zhang Singh Perez Scott Diaz Stone Lee Ahmed Clark Foster Green Khan Blake Hall Garcia Park Lewis Turner Lopez Lane Miller Reed Mason Cruz".split(
    " ",
  );
const jobs = [
  ["Head of People", "People"],
  ["Product Designer", "Design"],
  ["Software Engineer", "Engineering"],
  ["Marketing Lead", "Marketing"],
  ["Product Manager", "Product"],
  ["Account Executive", "Sales"],
  ["UX Researcher", "Design"],
  ["Backend Engineer", "Engineering"],
];
export function sample(today: string): Workspace {
  const people: Person[] = Array.from({ length: 156 }, (_, i) => {
    const name =
      names[i] ||
      first[i % 32] + " " + last[(i * 7 + Math.floor(i / 32) * 3) % 32];
    const [job, dept] = jobs[i % 8];
    return {
      id: "p" + i,
      name,
      email: name.toLowerCase().replace(" ", ".") + "@layers.example",
      job,
      dept,
      role: i === 0 ? "Owner" : i === 3 ? "Manager" : "Employee",
      portrait: portraits[i],
      start: add(
        today,
        -(i === 2
          ? 4
          : i === 0
            ? 1070
            : i < 13
              ? i * 2
              : i < 70
                ? i * 5
                : 380 + i * 3),
      ),
      manager: i === 0 ? undefined : i % 3 === 0 && i !== 3 ? "p3" : "p0",
      location: "New York",
      birth: add(today, i + 1).replace(/^\d{4}/, String(1987 + (i % 15))),
      archived: i >= 128 ? add(today, -(i - 127) * 12) : undefined,
      joined: true,
    };
  });
  const w = makeWorkspace("Layers Studio", people[0], today);
  w.demo = true;
  w.people = people;
  w.trial = "";
  w.created = add(today, -1070);
  w.hiring = hiring(true, today);
  w.flows = [2, 6, 7, 8, 9, 10].map((i, j) => ({
    id: "f" + i,
    person: "p" + i,
    kind: "Onboarding",
    tasks: w.templates[0].items.map((name, k) => ({
      name,
      owner: k === 1 ? "p0" : "p" + i,
      due: add(today, k + j),
      id: "t" + i + k,
      done: k <= j % 3,
    })),
  }));
  let future = add(today, 4);
  while ([0, 6].includes(new Date(future).getUTCDay())) future = add(future, 1);
  w.leaves = [4, 12, 13, 14, 15, 16, 17, 18, 1, 21, 22, 23, 24].map((i, j) => {
    const start = j < 8 ? add(today, -2) : add(future, j - 8),
      end = add(start, 4);
    return {
      id: "l" + i,
      person: "p" + i,
      type: w.policies[j % 3].name,
      start,
      end,
      days: leaveDays(w, people[i], start, end),
      note: "",
      status: j < 8 ? "Approved" : "Pending",
    };
  });
  for (let j = 0; j < 14; j++) {
    const start = add(today, j - 13);
    if (j === 13) continue;
    for (let k = 0; k < [6, 10, 8, 11, 5, 4, 7, 6, 9, 5, 7, 11, 6][j]; k++) {
      w.leaves.push({
        id: "old" + j + k,
        person: "p" + (30 + (j % 6) * 12 + k),
        type: "Annual leave",
        start,
        end: start,
        days: 1,
        note: "",
        status: "Approved",
      });
    }
  }
  const bars = [
    68, 72, 70, 76, 84, 82, 78, 85, 96, 92, 88, 81, 84, 78, 74, 65, 67, 60, 58,
    69, 71, 74, 78, 82, 77, 84, 90, 88, 95, 91, 51, 54, 53, 62, 67, 65, 81, 86,
    99, 94, 97, 93, 112, 103, 88, 85, 76, 72, 78, 76, 81, 73, 72, 83, 89, 100,
    96, 105, 103, 105,
  ];
  for (let i = 0; i < bars.length; i++) {
    const d = add(today, i - 59);
    for (let j = 0; j < bars[i]; j++) {
      const person = people[1 + j];
      if (person.start > d || status(w, person, d) === "On leave") continue;
      w.shifts.push({
        id: "s" + i + "-" + j,
        person: person.id,
        start: d + "T08:30:00Z",
        end: i === 59 ? undefined : d + "T17:00:00Z",
      });
    }
  }
  w.docs = [
    {
      id: "handbook",
      name: "Employee handbook",
      folder: "Policies",
      person: "",
      body: "Our core working hours are 10 am to 4 pm. We work remotely on Mondays and Fridays. Employees receive 20 days of annual leave each year. Submit requests through Leave at least five working days in advance. Contact your manager if you need sick leave.",
      size: 0,
      expires: "",
      sign: false,
      created: add(today, -100),
    },
    {
      id: "remote",
      name: "Remote work agreement",
      folder: "Agreements",
      person: "p0",
      body: "I agree to use company devices for work, keep records confidential and report any lost equipment promptly.",
      size: 0,
      expires: add(today, 26),
      sign: true,
      created: add(today, -3),
    },
  ];
  w.goals = [
    {
      id: "g1",
      person: "p0",
      name: "Complete quarterly team check-ins",
      due: add(today, 18),
      progress: 65,
      feedback: "",
      rating: 0,
    },
    {
      id: "g2",
      person: "p1",
      name: "Publish the new design system",
      due: add(today, 30),
      progress: 40,
      feedback: "",
      rating: 0,
    },
  ];
  w.events = [
    {
      at: today + "T00:00:00Z",
      actor: "James Wilson",
      text: "Requested annual leave",
      person: "p1",
    },
    {
      at: add(today, -1) + "T10:00:00Z",
      actor: "Sophia Chen",
      text: "Completed an onboarding task",
      person: "p2",
    },
  ];
  return w;
}
