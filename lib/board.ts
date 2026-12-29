import { add, type Workspace } from "./model";
export const phases = [
  "To do",
  "In progress",
  "Waiting",
  "In review",
  "Done",
] as const;
export const priorities = ["High", "Medium", "Low"] as const;
export const areas = [
  "Hiring",
  "Onboarding",
  "Payroll",
  "Benefits",
  "Compliance",
  "Performance",
  "Engagement",
  "Offboarding",
  "General",
] as const;
export type Phase = (typeof phases)[number];
export type WorkItem = {
  id: string;
  title: string;
  area: (typeof areas)[number];
  priority: (typeof priorities)[number];
  owner: string;
  due: string;
  phase: Phase;
  description: string;
  steps: { text: string; done: boolean }[];
  version: number;
  archived: boolean;
  history: { by: string; at: string; text: string; comment?: boolean }[];
};
export function board(w: Workspace, today: string): WorkItem[] {
  if (w.board) return w.board;
  if (!w.demo) return [];
  const examples: [string, number, number, number, number, number, string][] = [
    [
      "Shortlist product designers",
      0,
      0,
      0,
      0,
      0,
      "Review portfolios|Compare interview notes|Confirm shortlist",
    ],
    [
      "Update benefits handbook",
      3,
      0,
      1,
      3,
      3,
      "Review coverage|Update handbook",
    ],
    [
      "Plan the team offsite",
      6,
      0,
      2,
      6,
      8,
      "Confirm headcount|Collect venue quotes|Reserve space",
    ],
    ["Prepare welcome kits", 1, 0, 1, 4, 4, "Order badges|Pack equipment"],
    [
      "Run monthly payroll",
      2,
      1,
      0,
      2,
      -1,
      "Check hours|Reconcile adjustments|Approve payment file",
    ],
    [
      "Schedule panel interviews",
      0,
      1,
      1,
      0,
      1,
      "Collect availability|Book time slots|Confirm panel",
    ],
    [
      "Launch engagement survey",
      6,
      1,
      2,
      7,
      5,
      "Draft questions|Review anonymity settings|Send survey",
    ],
    [
      "Verify work permits",
      4,
      2,
      0,
      8,
      -2,
      "Request documents|Verify expiry dates",
    ],
    [
      "Confirm insurance renewal",
      3,
      2,
      1,
      1,
      2,
      "Request updated quote|Confirm terms",
    ],
    [
      "Review probation reports",
      5,
      3,
      0,
      0,
      0,
      "Collect manager notes|Review feedback|Sign off",
    ],
    [
      "Approve remote work policy",
      4,
      3,
      1,
      5,
      3,
      "Draft policy|Legal review|Publish changes",
    ],
    [
      "Complete exit interviews",
      7,
      4,
      1,
      1,
      -1,
      "Hold interviews|Document themes",
    ],
    ["Send offer letters", 0, 4, 0, 9, -2, "Approve offers|Send letters"],
    ["Publish training schedule", 6, 4, 2, 0, 0, "Book rooms|Share schedule"],
  ];
  return examples.map(([title, a, s, p, person, d, steps], i) => ({
    id: "example-" + i,
    title,
    area: areas[a],
    priority: priorities[p],
    phase: phases[s],
    owner: "p" + person,
    due: add(today, d),
    description: "",
    steps: steps
      .split("|")
      .map((text, j) => ({
        text,
        done: s === 4 || j < Math.min(s, steps.split("|").length - 1),
      })),
    version: 1,
    archived: false,
    history: [
      {
        by: "p0",
        at: add(today, -6) + "T08:00:00Z",
        text: "Created in " + phases[s],
      },
    ],
  }));
}
