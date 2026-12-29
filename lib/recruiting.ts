export const stages = [
  "Applied",
  "Shortlisted",
  "Interview",
  "Offer",
  "Hired",
  "Declined",
] as const;
export const statuses = [
  "Scheduled",
  "Confirmed",
  "Rescheduled",
  "Completed",
  "Canceled",
  "No-show",
] as const;
export type Job = {
  folder?: string;
  id: string;
  title: string;
  required: string[];
  preferred: string[];
  closed: boolean;
};
export type Candidate = {
  source?: string;
  phone?: string;
  call?: import("./screening").CallState;
  calls?: {
    by: string;
    at: string;
    status: import("./screening").CallState;
    note: string;
  }[];
  id: string;
  name: string;
  email: string;
  job: string;
  cv: string;
  filename: string;
  stage: (typeof stages)[number];
  added: string;
  note: string;
};
export type Interviewer = {
  person: string;
  phone: string;
  consent: boolean;
  active: boolean;
};
export type Meeting = {
  id: string;
  candidate: string;
  round: string;
  start: string;
  duration: number;
  place: string;
  panel: string[];
  status: (typeof statuses)[number];
  version: number;
  feedback: { person: string; text: string; at: string }[];
};
export type SMS = {
  id: string;
  meeting: string;
  version: number;
  to: string;
  phone: string;
  text: string;
  status: string;
  at: string;
  author: string;
  sid?: string;
  error?: string;
};
export type Hiring = {
  jobs: Job[];
  candidates: Candidate[];
  team: Interviewer[];
  meetings: Meeting[];
  messages: SMS[];
};
export function hiring(demo = false, today = ""): Hiring {
  const data: Hiring = {
    jobs: [],
    candidates: [],
    team: [],
    meetings: [],
    messages: [],
  };
  if (!demo) return data;
  data.jobs = [
    {
      id: "design",
      title: "Product Designer",
      required: ["Figma", "Prototyping", "User research"],
      preferred: ["Design systems", "Accessibility", "Framer"],
      closed: false,
    },
    {
      id: "dev",
      title: "Frontend Engineer",
      required: ["React", "TypeScript", "CSS"],
      preferred: ["Next.js", "Playwright"],
      closed: false,
    },
    {
      id: "marketing",
      title: "Marketing Lead",
      required: ["SEO", "Analytics"],
      preferred: ["HubSpot", "Campaigns"],
      closed: false,
    },
  ];
  data.team = ["p1", "p2", "p3", "p5"].map((person, i) => ({
    person,
    phone: "+1202555010" + i,
    active: true,
    consent: true,
  }));
  const examples = [
    [
      "Maya Patel",
      "design",
      "Product designer with five years of experience in B2B software.",
      "Led user research for a team scheduling app and tested workflows with 24 customers. Built a Figma library used by four squads.",
      "Prototyping, design systems, accessibility, usability testing",
    ],
    [
      "Theo Brooks",
      "dev",
      "Frontend engineer working on collaborative tools.",
      "Built a real-time editing interface using React and TypeScript.",
      "CSS, Next.js, Playwright",
    ],
    [
      "Nora Park",
      "design",
      "Interaction designer for mobile and web products.",
      "Introduced prototyping and user research into weekly product reviews.",
      "Figma, Framer, motion design",
    ],
    [
      "Jonah Miller",
      "marketing",
      "Growth marketer for independent brands.",
      "Managed paid search campaigns. Built reporting dashboards in HubSpot.",
      "SEO, analytics, copywriting",
    ],
    [
      "Leah Garcia",
      "dev",
      "Web application developer.",
      "Migrated a legacy storefront to React.",
      "CSS, JavaScript, HTML",
    ],
    [
      "Ari Cohen",
      "design",
      "Visual designer for retail and education.",
      "Delivered two accessible product launches.",
      "Figma, design systems, illustration",
    ],
    [
      "Eli Mason",
      "marketing",
      "Content strategist and lifecycle marketer.",
      "Owned newsletter campaigns and SEO.",
      "Editing, analytics, research",
    ],
    [
      "Amara Okafor",
      "dev",
      "Engineer focused on design tooling.",
      "Built a React component library with typed tests.",
      "TypeScript, CSS, Vitest",
    ],
  ];
  data.candidates = examples.map(([name, job, bio, experience, skills], i) => ({
    name,
    job,
    id: "c" + i,
    email: name.toLowerCase().replace(" ", ".") + "@example.com",
    cv:
      name +
      "\n" +
      name.toLowerCase().replace(" ", ".") +
      "@example.com\n" +
      bio +
      "\n\nExperience\n" +
      experience +
      "\n\nSkills\n" +
      skills,
    phone: "+1202555012" + i,
    filename: "",
    stage: stages[[0, 2, 1, 2, 0, 0, 1, 3][i]],
    added: new Date(Date.parse(today) - 86400000 * (i + 1)).toISOString(),
    note: "",
  }));
  data.meetings = [1, 3].map((n, i) => ({
    id: "i" + n,
    candidate: "c" + n,
    round: i ? "Team interview" : "Technical interview",
    start: new Date(Date.parse(today) + (i ? 62 : 34) * 3600000).toISOString(),
    duration: 45,
    place: i ? "Studio - Room 2" : "Video call",
    panel: i ? ["p3"] : ["p1", "p2"],
    status: i ? "Confirmed" : "Scheduled",
    version: 1,
    feedback: [],
  }));
  return data;
}
export function terms(s: string) {
  return [
    ...new Map(
      s
        .split(/[,\n]/)
        .map((t) => t.trim().replace(/\s+/g, " "))
        .filter(Boolean)
        .filter(
          (t, i, arr) =>
            arr.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i,
        )
        .map((t) => [t.toLowerCase(), t]),
    ).values(),
  ];
}
export function pattern(term: string) {
  const escaped = term
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return new RegExp(
    "(?<![\\p{L}\\p{N}_])" + escaped + "(?![\\p{L}\\p{N}_]|[+#])",
    "iu",
  );
}
export function matches(job: Job, text: string) {
  const content = text
    .normalize("NFKC")
    .replace(/[\w.+-]{1,64}@[\w.-]{1,190}\.[a-z]{2,}/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ");
  const test = (term: string) => pattern(term.normalize("NFKC")).test(content);
  const required = job.required.filter(test),
    preferred = job.preferred.filter(test);
  return {
    required,
    preferred,
    complete: required.length === job.required.length,
    found: [...required, ...preferred],
  };
}
export const live = (m: Meeting) =>
  ["Scheduled", "Confirmed", "Rescheduled"].includes(m.status);
export function overlaps(a: Meeting, b: Meeting) {
  return (
    a.id !== b.id &&
    live(a) &&
    live(b) &&
    Date.parse(a.start) < Date.parse(b.start) + 60000 * b.duration &&
    Date.parse(b.start) < Date.parse(a.start) + 60000 * a.duration &&
    (a.candidate === b.candidate || a.panel.some((id) => b.panel.includes(id)))
  );
}
export const stamp = (d: string) =>
  new Date(d).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }) + " UTC";
export function draftText(m: Meeting, c: Candidate, kind = "Status update") {
  const first = c.name.split(" ")[0];
  const when = stamp(m.start);
  if (kind === "Reminder")
    return (
      "Reminder for your " +
      m.round.toLowerCase() +
      " with " +
      first +
      " on " +
      when +
      ". " +
      m.place +
      ". Please check Insight for details."
    );
  if (kind === "Feedback request")
    return (
      "Please add your feedback for " +
      first +
      "'s " +
      m.round.toLowerCase() +
      " in Insight. Thank you!"
    );
  return (
    "Interview update - " +
    first +
    " - " +
    m.round +
    " - " +
    m.status +
    ". " +
    when +
    ". " +
    (live(m) ? m.place + ". " : "") +
    "See Insight for details."
  );
}
