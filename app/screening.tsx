"use client";
import { useState, useRef, useMemo, useEffect } from "react";
import {
  FolderOpen,
  Check,
  CircleAlert,
  FileCheck2,
  Settings2,
  Download,
  ChevronDown,
  Phone,
  PhoneCall,
  FileText,
  Search,
  RotateCw,
  ArrowRight,
} from "lucide-react";
import { Dialog, useHR, Empty, saveAs, values } from "./ui";
import {
  ats,
  callStates,
  emailIn,
  phoneIn,
  nameIn,
  rank,
} from "@/lib/screening";
import { type Candidate, matches, stamp } from "@/lib/recruiting";
import { encode, extract } from "./cv";

export function Report({ text }: { text: string }) {
  const report = ats(text);
  return (
    <details className="atsReport">
      <summary>
        <span className="actions">
          <FileCheck2 /> ATS readability
        </span>
        <span className={"quality " + (report.ok ? "good" : "")}>
          {report.ok ? "Checks passed" : report.issues.length + " to review"}
          <ChevronDown />
        </span>
      </summary>
      {report.checks.map(([label, ok, tip]) => (
        <div key={label} className={ok ? "passCheck" : "failCheck"}>
          {ok ? <Check /> : <CircleAlert />}
          {ok ? label : tip}
        </div>
      ))}
      <small>
        Text checks use English section headings. Check reading order against
        the original. Results do not affect the call order.
      </small>
    </details>
  );
}
function LogCall({ c, close }: { c: Candidate; close: () => void }) {
  const { run, busy } = useHR();
  const [error, set] = useState("");
  return (
    <Dialog title={"Call · " + c.name} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const v = values(e.currentTarget);
          const result = await run(
            "hire.call",
            { ...v, id: c.id },
            "Call recorded",
          );
          if (result) close();
          else set("Could not record this call. Try again.");
        }}
      >
        <div className="between">
          <span>{c.email}</span>
          {c.phone ? (
            <a
              href={"tel:" + c.phone.replace(/[^\d+]/g, "")}
              className="btn primary"
            >
              <Phone />
              {c.phone}
            </a>
          ) : (
            <small>Phone missing</small>
          )}
        </div>
        <label>
          Call outcome
          <select name="status" defaultValue={c.call || "Reached"}>
            {callStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Notes
          <textarea
            name="note"
            maxLength={600}
            placeholder="Add a follow-up note or preferred callback time."
          />
        </label>
        <button className="primary" disabled={busy}>
          Save call
        </button>
        {error && <div className="error">{error}</div>}
      </form>
      {c.calls?.map((entry, i) => (
        <div className="paper block" key={i}>
          <strong>
            {entry.status} · {entry.by}
          </strong>
          <small>{stamp(entry.at)}</small>
          {entry.note && <p>{entry.note}</p>}
        </div>
      ))}
    </Dialog>
  );
}
export function CallList({
  initial,
  setJobId,
  review,
}: {
  initial: string;
  setJobId: (job: string) => void;
  review: (id: string) => void;
}) {
  const { w, open } = useHR(),
    h = w.hiring!;
  const [id, pick] = useState(initial),
    [coverage, setCoverage] = useState("All applicants"),
    [quality, setQuality] = useState("All CVs"),
    [state, setState] = useState("Open calls"),
    [query, find] = useState(""),
    [logging, log] = useState("");
  const job =
    h.jobs.find((j) => j.id === id) ||
    h.jobs.find((j) => !j.closed) ||
    h.jobs[0];
  const ranked = useMemo(
    () => (job ? rank(job, h.candidates) : []),
    [job, h.candidates],
  );
  if (!job)
    return (
      <Empty action="Create job" click={() => open("hire.job")}>
        Create a job with the skills you want to check.
      </Empty>
    );
  const rows = ranked.filter(
    ({ c, m, ats }) =>
      (coverage === "All applicants" ||
        (coverage === "All required"
          ? m.complete
          : coverage === "At least one required"
            ? m.required.length > 0
            : !m.complete)) &&
      (quality === "All CVs" || ats.ok === (quality === "Checks passed")) &&
      (state === "All calls" ||
        (state === "Open calls"
          ? c.call !== "Reached"
          : state === (c.call || "Not called"))) &&
      [c.name, c.email, c.cv]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const current = h.candidates.find((c) => c.id === logging);
  const exportRows = async () => {
    const papa = (await import("papaparse")).default;
    saveAs(
      "call-list.csv",
      "\ufeff" +
        papa.unparse(
          rows.map((r) => ({
            job: job.title,
            rank: r.rank,
            name: r.c.name,
            email: r.c.email,
            phone: r.c.phone || "",
            matched_required: r.m.required.join(", "),
            missing_required: r.missing.join(", "),
            matched_preferred: r.m.preferred.join(", "),
            readability_flags: r.ats.issues.join(" "),
            status: r.c.call || "Not called",
          })),
          { escapeFormulae: true },
        ),
      "text/csv",
    );
  };
  const next = rows[0];
  return (
    <div className="callList">
      {current && <LogCall c={current} close={() => log("")} />}
      <div className="between wrap jobLine">
        <select
          aria-label="Call list job"
          value={job.id}
          onChange={(e) => {
            pick(e.target.value);
            setJobId(e.target.value);
            find("");
          }}
        >
          {h.jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
              {j.closed ? " · Closed" : ""}
            </option>
          ))}
        </select>
        <div className="actions">
          <button onClick={() => open("hire.job", job.id)}>
            <Settings2 />
            Keywords
          </button>
          <button disabled={!rows.length} onClick={exportRows}>
            <Download />
            Export CSV
          </button>
        </div>
      </div>
      {next && (
        <section className="card firstCall">
          <div className="nextPerson">
            <div className="actions callKicker">
              <PhoneCall />
              {state === "Reached"
                ? "Highest match"
                : rows[1]?.rank === next.rank
                  ? "Tied for first in this view"
                  : "Suggested first call"}
            </div>
            <h2>{next.c.name}</h2>
            <small>
              {next.c.phone || "Phone missing"} · {next.c.email}
            </small>
          </div>
          <div className="matchBars">
            {(["required", "preferred"] as const)
              .filter((type) => job[type].length)
              .map((type) => (
                <div key={type}>
                  <div className="between">
                    <span>
                      {type === "required" ? "Required" : "Preferred"}
                    </span>
                    <b>
                      {next.m[type].length} / {job[type].length}
                    </b>
                  </div>
                  <div className={"blocks " + type}>
                    {job[type].map((term) => (
                      <i
                        title={term}
                        key={term}
                        className={next.m.found.includes(term) ? "met" : ""}
                      />
                    ))}
                  </div>
                </div>
              ))}
          </div>
          <div className="callActions">
            <button className="primary" onClick={() => log(next.c.id)}>
              <Phone />
              Call details
            </button>
            <button onClick={() => review(next.c.id)}>
              Review CV
              <ArrowRight />
            </button>
          </div>
        </section>
      )}
      <div className="card callCard">
        <div className="between wrap">
          <h3>
            Call order · {rows.length} of {ranked.length}
          </h3>
          <small>Applied and shortlisted candidates</small>
        </div>
        <p>
          Ranked by distinct required terms, then preferred terms. Equal matches
          share a rank. Readability flags are for manual review.
        </p>
        <div className="queueFilters">
          <label className="search">
            <Search />
            <input
              value={query}
              onChange={(e) => find(e.target.value)}
              placeholder="Name or CV text"
              aria-label="Name or CV text"
            />
          </label>
          {[
            [
              coverage,
              setCoverage,
              [
                "All applicants",
                "All required",
                "At least one required",
                "Missing required",
              ],
              "Keyword filter",
            ],
            [
              quality,
              setQuality,
              ["All CVs", "Checks passed", "Needs review"],
              "ATS filter",
            ],
            [
              state,
              setState,
              ["Open calls", "All calls", ...callStates],
              "Call filter",
            ],
          ].map(([value, setter, opts, label]) => (
            <select
              key={String(label)}
              aria-label={String(label)}
              value={String(value)}
              onChange={(e) => (setter as (s: string) => void)(e.target.value)}
            >
              {(opts as string[]).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          ))}
        </div>
        <div className="rankLine titles">
          {[
            "Rank",
            "Candidate",
            "Keywords",
            "ATS readability",
            "Call status",
            "",
          ].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        {rows.map(({ c, rank, m, missing, ats }) => (
          <div className="rankLine" key={c.id}>
            <b className="rankNo">{rank}</b>
            <button className="plain rankName" onClick={() => review(c.id)}>
              <span className={"monogram color" + (c.name.charCodeAt(0) % 4)}>
                {c.name
                  .split(" ")
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </span>
              <div>
                <strong>{c.name}</strong>
                <small>{c.stage}</small>
              </div>
            </button>
            <details>
              <summary>
                {m.required.length}/{job.required.length} required
                <ChevronDown />
              </summary>
              <small>{m.found.join(" · ") || "No keywords found"}</small>
              {!!missing.length && (
                <small>Missing · {missing.join(", ")}</small>
              )}
              <small>
                {m.preferred.length}/{job.preferred.length} preferred
              </small>
            </details>
            <button
              className={"plain quality " + (ats.ok ? "good" : "")}
              onClick={() => review(c.id)}
            >
              {ats.ok ? <Check /> : <CircleAlert />}
              {ats.ok ? "Passed" : "Review (" + ats.issues.length + ")"}
            </button>
            <span className="callStatus">{c.call || "Not called"}</span>
            <button
              aria-label={"Call details for " + c.name}
              onClick={() => log(c.id)}
            >
              <Phone />
              Log call
            </button>
          </div>
        ))}
        {!rows.length && (
          <Empty
            action="Clear filters"
            click={() => {
              setState("All calls");
              setQuality("All CVs");
              setCoverage("All applicants");
              find("");
            }}
          >
            No applications match these filters.
          </Empty>
        )}
      </div>
    </div>
  );
}
type Entry = { name: string; id: string; issue?: string };
type Item = {
  file?: File;
  filename: string;
  source: string;
  name: string;
  email: string;
  phone: string;
  cv: string;
  error: string;
  selected: boolean;
  saved?: boolean;
};
async function cloud(
  data: Record<string, string>,
): Promise<{ files: Entry[]; name: string; next?: string; data?: string }> {
  const res = await fetch("/api/drive", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-insight": "workspace" },
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw Error(body.error || "Drive request failed.");
  return body;
}
export function DriveImport({
  initial,
  close,
  done,
}: {
  initial: string;
  close: () => void;
  done: (j: string) => void;
}) {
  const { w, run } = useHR(),
    h = w.hiring!,
    jobs = h.jobs.filter((j) => !j.closed);
  const [id, pick] = useState(initial),
    [rows, set] = useState<Item[]>([]),
    [working, work] = useState(""),
    [error, fail] = useState(""),
    [folderTitle, title] = useState(""),
    [focus, choose] = useState(-1);
  const job = jobs.find((j) => j.id === id) || jobs[0];
  const dir = useRef<HTMLInputElement>(null),
    files = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const stop = useRef(false);
  useEffect(() => {
    dir.current?.setAttribute("webkitdirectory", "");
    return () => {
      stop.current = true;
    };
  }, []);
  const patch = (i: number, p: Partial<Item>) =>
    set((old) => old.map((r, n) => (i === n ? { ...r, ...p } : r)));
  const duplicate = (r: Item) =>
    h.candidates.some(
      (c) =>
        c.job === job.id &&
        (c.email === r.email.trim().toLowerCase() || c.source === r.source),
    );
  const invalid = (r: Item) =>
    !r.name.trim() ||
    r.name.trim().length > 120 ||
    (!!r.phone && !/^\+?[0-9() .-]{7,31}$/.test(r.phone)) ||
    !r.cv.trim() ||
    r.cv.length > 50000 ||
    !/^.+@.+\..+$/.test(r.email.trim());
  const scan = async (local?: File[]) => {
    stop.current = false;
    fail("");
    work("Reading folder…");
    set([]);
    choose(-1);
    try {
      const entries: Entry[] = [];
      if (local) {
        title(local[0]?.webkitRelativePath.split("/")[0] || "Selected files");
        local.forEach((f, i) => entries.push({ name: f.name, id: String(i) }));
      } else {
        let page = "";
        do {
          const result = await cloud({ job: job.id, page });
          title(result.name);
          entries.push(...result.files);
          page = result.next || "";
        } while (page && entries.length <= 200 && !stop.current);
      }
      if (entries.length > 200)
        throw Error(
          "Use a folder with up to 200 files. Split larger folders by job or batch.",
        );
      if (!entries.length) throw Error("This folder is empty.");
      const seen = new Set<string>();
      for (const [n, e] of entries.entries()) {
        if (stop.current) break;
        work("Reading " + (n + 1) + " of " + entries.length);
        const item: Item = {
          filename: e.name,
          name: "",
          source: local
            ? "folder:" +
              (local[n].webkitRelativePath || e.name).slice(-180) +
              ":" +
              local[n].size
            : "drive:" + e.id,
          cv: "",
          email: "",
          phone: "",
          error: "",
          selected: false,
        };
        try {
          if (e.issue) throw Error(e.issue);
          if (!/\.(docx|pdf|txt)$/i.test(e.name))
            throw Error("Unsupported file type");
          if (
            h.candidates.some(
              (c) => c.job === job.id && c.source === item.source,
            )
          )
            throw Error("Previously imported file");
          let f = local?.[n];
          if (!f) {
            const payload = await cloud({ job: job.id, file: e.id });
            f = new File(
              [Uint8Array.from(atob(payload.data!), (ch) => ch.charCodeAt(0))],
              payload.name,
            );
          }
          const cv = (await extract(f)).trim();
          if (!cv || cv.length > 50000)
            throw Error(
              cv
                ? "Text exceeds 50,000 characters"
                : "No readable text. Check for a scan.",
            );
          item.file = f;
          item.cv = cv;
          item.name = nameIn(cv, e.name);
          item.email = emailIn(cv);
          item.phone = phoneIn(cv);
          item.selected =
            !invalid(item) &&
            !duplicate(item) &&
            !seen.has(item.email) &&
            ats(cv).ok;
          seen.add(item.email);
        } catch (ex) {
          item.error = (ex as Error).message.slice(0, 160);
        }
        set((old) => [...old, item]);
      }
    } catch (ex) {
      fail((ex as Error).message);
    } finally {
      work("");
    }
  };
  const unique = new Set<string>();
  const chosen = rows.filter(
    (r) =>
      r.selected &&
      !r.saved &&
      !r.error &&
      !duplicate(r) &&
      !invalid(r) &&
      !unique.has(r.email.trim().toLowerCase()) &&
      unique.add(r.email.trim().toLowerCase()),
  );
  async function save() {
    stop.current = false;
    fail("");
    let count = 0;
    const seen = new Set<string>();
    choose(-1);
    try {
      for (const r of chosen) {
        if (stop.current) break;
        const mail = r.email.trim().toLowerCase();
        if (seen.has(mail)) continue;
        work("Saving " + (count + 1) + " of " + chosen.length);
        const result = await run(
          "hire.candidate",
          {
            name: r.name.trim(),
            email: mail,
            phone: r.phone.trim(),
            cv: r.cv,
            job: job.id,
            source: r.source,
            filename:
              r.filename
                .slice(0, -(r.filename.split(".").pop()!.length + 1))
                .slice(0, 110) +
              "." +
              r.filename.split(".").pop(),
            file: await encode(r.file!),
          },
          "",
          true,
        );
        if (!result) {
          fail(
            "Some applications could not be saved. Check the candidate fields and try again. Saved records are kept.",
          );
          break;
        }
        seen.add(mail);
        count++;
        patch(rows.indexOf(r), { saved: true, selected: false });
      }
      if (count === chosen.length) done(job.id);
    } catch (ex) {
      fail((ex as Error).message);
    } finally {
      work("");
    }
  }
  const current = rows[focus];
  return (
    <Dialog
      title="Import CV folder"
      wide
      close={() => {
        if (!working) close();
      }}
    >
      <div className="driveImport">
        <label>
          Job opening
          <select
            value={job.id}
            disabled={!!working}
            onChange={(e) => {
              pick(e.target.value);
              set([]);
              choose(-1);
              fail("");
              title("");
            }}
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>
        </label>
        <div className="sourcePanel">
          <h3>
            <FolderOpen /> Google Drive
          </h3>
          {w.links.drive ? (
            <>
              <input
                aria-label="Google Drive folder link"
                key={job.id}
                ref={folder}
                defaultValue={job.folder || ""}
                placeholder="Paste a Google Drive folder link or ID"
              />
              <div className="actions wrap">
                <button
                  disabled={!!working}
                  onClick={async () => {
                    work("Connecting…");
                    fail("");
                    const result = await run(
                      "hire.folder",
                      { id: job.id, folder: folder.current?.value },
                      "",
                      true,
                    );
                    if (!result) {
                      fail("Check the folder link and connection settings.");
                      work("");
                      return;
                    }
                    await scan();
                  }}
                >
                  <RotateCw />
                  Scan Drive folder
                </button>
                {job.folder && (
                  <button
                    disabled={!!working}
                    onClick={async () => {
                      await run(
                        "hire.folder",
                        { id: job.id, folder: "" },
                        "Disconnected",
                        true,
                      );
                      set([]);
                      choose(-1);
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </>
          ) : (
            <p>
              {w.demo
                ? "Use example CVs or choose a folder synced to your computer. The demo is separate from your Google account."
                : "Select a synced folder below. To link Google Drive directly, configure a read-only service account on the server for workspace " +
                  w.org +
                  "."}
            </p>
          )}
          <input
            ref={dir}
            hidden
            type="file"
            multiple
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = "";
              if (list.length) scan(list);
            }}
          />
          <input
            ref={files}
            hidden
            type="file"
            multiple
            accept=".pdf,.docx,.txt"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              e.target.value = "";
              if (list.length) scan(list);
            }}
          />
          <div className="actions wrap">
            <button disabled={!!working} onClick={() => dir.current?.click()}>
              Choose synced folder
            </button>
            <button disabled={!!working} onClick={() => files.current?.click()}>
              Select files
            </button>
            {w.demo && (
              <button
                disabled={!!working}
                onClick={() =>
                  scan(
                    ["Mina Ross", "Chris Lin", "Stella Ali"].map(
                      (n, i) =>
                        new File(
                          [
                            n +
                              "\n" +
                              n.split(" ")[0].toLowerCase() +
                              "@example.org\n+1202555017" +
                              i +
                              "\n\nExperience\nWorked on collaborative software and customer onboarding for a growing team.\n\nSkills\n" +
                              [
                                ...job.required.slice(i ? 1 : 0),
                                ...job.preferred.slice(i),
                              ].join(", "),
                          ],
                          n + ".txt",
                        ),
                    ),
                  )
                }
              >
                Try sample folder
              </button>
            )}
          </div>
        </div>
        <small>
          PDF, DOCX or TXT · Google Docs via Drive · 5 MB per file. Verify
          parsed contact details before import. Flagged CVs can be inspected and
          selected manually.
        </small>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {!!rows.length && (
          <>
            <div className="between">
              <strong>
                {folderTitle} · {rows.length} files
              </strong>
              <small>{chosen.length} selected</small>
            </div>
            <div className="importRows">
              {rows.map((r, i) => {
                const dupe = duplicate(r),
                  check = ats(r.cv),
                  matched = matches(job, r.cv);
                const reason = r.saved
                  ? "Imported"
                  : r.error ||
                    (dupe
                      ? "Already in this job"
                      : invalid(r)
                        ? "Check contact fields"
                        : check.ok
                          ? "Checks passed"
                          : "Review ATS flags");
                return (
                  <div key={r.source + i} className="fileLine">
                    <input
                      aria-label={"Select " + r.filename}
                      type="checkbox"
                      disabled={
                        !!working || !!r.error || r.saved || dupe || invalid(r)
                      }
                      checked={r.selected && !dupe && !invalid(r)}
                      onChange={(e) => patch(i, { selected: e.target.checked })}
                    />
                    <button
                      className="plain"
                      onClick={() => choose(i === focus ? -1 : i)}
                      disabled={!!r.error || r.saved || !!working}
                    >
                      <div>
                        <strong>{r.filename}</strong>
                        <small>{reason}</small>
                      </div>
                      {r.cv && (
                        <span>
                          {matched.required.length}/{job.required.length}{" "}
                          required
                        </span>
                      )}
                      <ChevronDown />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
        {current && (
          <div className="editImport">
            <strong>{current.filename}</strong>
            <label>
              Name
              <input
                maxLength={120}
                value={current.name}
                onChange={(e) => patch(focus, { name: e.target.value })}
              />
            </label>
            <div className="formGrid">
              <label>
                Email
                <input
                  type="email"
                  value={current.email}
                  onChange={(e) => patch(focus, { email: e.target.value })}
                />
              </label>
              <label>
                Phone
                <input
                  value={current.phone}
                  onChange={(e) => patch(focus, { phone: e.target.value })}
                />
              </label>
            </div>
            <label>
              Extracted text
              <textarea
                rows={5}
                value={current.cv}
                maxLength={50000}
                onChange={(e) => patch(focus, { cv: e.target.value })}
              />
            </label>
            <Report text={current.cv} />
          </div>
        )}
        <div className="formFooter">
          {working ? (
            <>
              <small role="status">{working}</small>
              <button
                onClick={() => {
                  stop.current = true;
                }}
              >
                Stop after this file
              </button>
            </>
          ) : (
            <>
              <button onClick={close}>Close</button>
              <button
                className="primary"
                onClick={save}
                disabled={!chosen.length}
              >
                Import {chosen.length} & view call list
              </button>
            </>
          )}
        </div>
      </div>
    </Dialog>
  );
}
