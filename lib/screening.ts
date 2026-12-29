import { matches, type Job, type Candidate } from "./recruiting";
export const callStates = [
  "Not called",
  "No answer",
  "Call back",
  "Reached",
] as const;
export type CallState = (typeof callStates)[number];
export const emailIn = (s: string) =>
  s.match(/[\w.+-]{1,64}@[\w.-]{1,190}\.[a-z]{2,}/i)?.[0].toLowerCase() || "";
export function phoneIn(s: string) {
  const hit = s.match(/(?:^|\s)(\+?\d[\d ().-]{7,23}\d)(?=\s|$)/gm) || [];
  return (
    hit
      .map((p) => p.trim())
      .find((p) => {
        const digits = p.replace(/\D/g, "");
        return (
          digits.length >= 10 &&
          digits.length <= 15 &&
          !/^\d{4}\D+\d{4}/.test(p)
        );
      }) || ""
  );
}
export function nameIn(cv: string, file: string) {
  const line = cv
    .split(/\r?\n/)
    .slice(0, 4)
    .map((t) => t.trim().split(/[|•]/)[0].trim())
    .find(
      (t) =>
        /^[\p{L}.'’ -]{3,70}$/u.test(t) &&
        !/\b(curriculum vitae|resume|cv|summary|skills|experience|education|profile)\b/i.test(
          t,
        ),
    );
  return (
    line ||
    file
      .replace(/\.[^.]+$/, "")
      .replace(/[_-]+/g, " ")
      .replace(/\b(cv|resume)\b/gi, "")
      .trim()
  );
}
export function ats(text: string) {
  const s = text.normalize("NFKC").trim();
  const checks = [
    [
      "Readable text",
      s.replace(/\s/g, "").length >= 90,
      "Very little text. Check for a scan or missing pages.",
    ],
    [
      "Text quality",
      !/\uFFFD|[\u0000-\u0008]|(?:\b\p{L}\s+){6,}/u.test(s) &&
        !/(?:\S{100,})/.test(s),
      "Check for broken words or unreadable characters.",
    ],
    [
      "Email detected",
      !!emailIn(s),
      "No recognizable email in the CV. Verify contact details.",
    ],
    [
      "Experience section",
      /(?:^|\n)\s*(?:(?:professional|work|relevant|employment|career|project|technical|selected|industry|job)\s+)?(?:experience|employment|work history|career history|projects|internships)\b/im.test(
        s,
      ),
      "Check that experience or project history was extracted.",
    ],
    [
      "Skills or education",
      /(?:^|\n)\s*(?:(?:key|technical|core|professional|relevant|academic|hard)\s+)?(?:skills|competencies|education|qualifications|technologies|training|certifications)\b/im.test(
        s,
      ),
      "Check for a skills or education heading.",
    ],
  ] as const;
  const issues = checks.filter((x) => !x[1]).map((x) => x[2]);
  return { checks, issues, ok: issues.length === 0 };
}
export function rank(job: Job, people: Candidate[]) {
  const result = people
    .filter(
      (c) => c.job === job.id && ["Applied", "Shortlisted"].includes(c.stage),
    )
    .map((c) => {
      const m = matches(job, c.cv);
      return {
        c,
        m,
        ats: ats(c.cv),
        missing: job.required.filter((t) => !m.required.includes(t)),
        rank: 0,
      };
    })
    .sort(
      (a, b) =>
        b.m.required.length - a.m.required.length ||
        b.m.preferred.length - a.m.preferred.length ||
        a.c.added.localeCompare(b.c.added),
    );
  result.forEach((item, i) => {
    const prev = result[i - 1];
    item.rank =
      prev &&
      item.m.required.length === prev.m.required.length &&
      item.m.preferred.length === prev.m.preferred.length
        ? prev.rank
        : i + 1;
  });
  return result;
}
export function folderId(value: string) {
  const s = value.trim();
  return (
    /^(?:https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/)?([A-Za-z0-9_-]{10,150})(?:[?#].*)?$/.exec(
      s,
    )?.[1] || ""
  );
}
