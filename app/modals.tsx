"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Building2,
  ChevronRight,
  ClipboardCopy,
  Download,
  FileText,
  LogOut,
  Mail,
  Plus,
  Search,
  Settings2,
} from "lucide-react";
import {
  add,
  available,
  bill,
  canLead,
  dateText,
  iso,
  roles,
  status,
  type Person,
  type Plan,
} from "@/lib/model";
import {
  Badge,
  Dialog,
  Empty,
  Field,
  Identity,
  Select,
  Submit,
  saveAs,
  useHR,
  values,
  type Payload,
} from "./ui";
import { pages } from "./dashboard";
import { HiringDialog } from "./hiring-dialog";
import { stamp, live } from "@/lib/recruiting";
import { hours } from "./pages";
export function Modals({
  error,
  link,
  msg,
}: {
  error: string;
  link: string;
  msg: string;
}) {
  const {
    w,
    me,
    today,
    admin,
    owner,
    run,
    active,
    open,
    close,
    modal,
    record,
    go,
    busy,
    notify,
  } = useHR();
  const [pair, pairing] = useState<{ secret: string; qr: string }>(),
    [recovery, setRecovery] = useState(""),
    [q, setQ] = useState(""),
    [kind, choose] = useState("Onboarding"),
    [person, setPerson] = useState(record || me.id),
    [invalid, setError] = useState(""),
    [answer, reply] = useState(""),
    [working, setWorking] = useState(false);
  const p = w.people.find((p) => p.id === record),
    team = active.filter((x) => canLead(me, x) || me === x);
  const options = (list = active): [string, string][] =>
    list.map((p) => [p.id, p.name]);
  const people = (label = "Employee", list = team, v = me.id) => (
    <Select
      label={label}
      name="person"
      options={options(list)}
      value={v}
      onChange={setPerson}
    />
  );
  const match = (v: string) => v.toLowerCase().includes(q.toLowerCase());
  const show = (title: string, body: ReactNode, wide = false) => (
    <Dialog title={title} close={close} wide={wide}>
      {body}
      {(invalid || error) && (
        <div role="alert" className="error">
          {invalid || error}
        </div>
      )}
      {msg && (
        <div className="inlineMsg" role="status">
          {msg}
        </div>
      )}
    </Dialog>
  );
  const form = (
    title: string,
    fields: ReactNode,
    label: string,
    submit: (v: Record<string, string>, el: HTMLFormElement) => unknown,
    wide = false,
  ) =>
    show(
      title,
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setWorking(true);
          setError("");
          try {
            await submit(values(e.currentTarget), e.currentTarget);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setWorking(false);
          }
        }}
      >
        {fields}
        <div className="formFooter">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <Submit busy={busy || working} label={label} />
        </div>
      </form>,
      wide,
    );
  const action = (name: string, v: Payload = {}, msg = "Changes saved") =>
    run(name, v, msg);
  const personal = (p?: Person) => (
    <>
      <Field name="name" label="Full name" value={p?.name} autoFocus />
      <Field name="phone" label="Phone" optional value={p?.phone} />
      <Field
        name="birth"
        label="Date of birth"
        type="date"
        max={today}
        optional
        value={p?.birth}
      />
      <Field
        name="emergency"
        label="Emergency contact"
        optional
        value={p?.emergency}
      />
    </>
  );
  useEffect(() => {
    if (modal === "notifications") run("read", {}, "", true);
    if (modal === "factor" && !w.factor)
      run("setup", {}, "", true).then((r) => pairing(r?.setup));
  }, []);
  if (modal.startsWith("hire.")) return <HiringDialog error={error} />;
  switch (modal) {
    case "search":
      return show(
        "Search Insight",
        <>
          <label className="search block">
            <Search />
            <input
              autoFocus
              placeholder="Search people, documents and pages"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          {pages
            .filter(
              ([id, label]) =>
                match(label) &&
                (admin ||
                  !["settings", "reports", "integrations", "billing"].includes(
                    id,
                  )) &&
                (owner || id !== "billing"),
            )
            .slice(0, 5)
            .map(([id, label, I]) => (
              <button className="listRow" key={id} onClick={() => go(id)}>
                <span className="actions">
                  <I />
                  {label}
                </span>
                <ChevronRight />
              </button>
            ))}
          {active
            .filter((p) => match(p.name + " " + p.email))
            .slice(0, 6)
            .map((p) => (
              <button
                className="listRow"
                key={p.id}
                onClick={() => open("person", p.id)}
              >
                <Identity p={p} />
                <ChevronRight />
              </button>
            ))}
          {w.docs
            .filter((d) => match(d.name))
            .slice(0, 5)
            .map((d) => (
              <button
                className="listRow"
                key={d.id}
                onClick={() => open("doc", d.id)}
              >
                <FileText />
                {d.name}
                <ChevronRight />
              </button>
            ))}
          {![
            ...pages.map((a) => a[1]),
            ...active.map((x) => x.name + " " + x.email),
            ...w.docs.map((d) => d.name),
          ].some(match) && <Empty>No matching results.</Empty>}
        </>,
      );
    case "account":
    case "company":
      return show(
        modal === "company" ? "Workspace" : "My account",
        <>
          <div className="block">
            <Identity p={me} size={46} sub={me.role + " · " + w.name} />
          </div>
          {w.demo && (
            <div className="notice">
              You’re exploring a demo with fictional records. Changes stay in
              this browser’s demo workspace.
            </div>
          )}
          <button className="listRow" onClick={() => open("profile")}>
            Edit profile
            <ChevronRight />
          </button>
          {!w.demo && (
            <button className="listRow" onClick={() => open("password")}>
              Set password
              <ChevronRight />
            </button>
          )}
          {w.hasPassword && (
            <button className="listRow" onClick={() => open("factor")}>
              Two-step verification · {w.factor ? "On" : "Off"}
              <ChevronRight />
            </button>
          )}
          {admin && (
            <button className="listRow" onClick={() => go("settings")}>
              Workspace settings
              <Settings2 />
            </button>
          )}
          {w.demo && (
            <>
              <a href="/signup" className="listRow">
                Create your workspace
                <ArrowRight />
              </a>
              <button className="listRow" onClick={() => open("reset")}>
                Reset demo
                <ChevronRight />
              </button>
            </>
          )}
          <a href="/login" className="listRow">
            Switch workspace
            <Building2 />
          </a>
          <button className="listRow" onClick={() => run("logout")}>
            {w.demo ? "Exit demo" : "Log out"}
            <LogOut />
          </button>
        </>,
      );
    case "profile":
      return form("My profile", personal(me), "Save changes", (v) =>
        action("profile", v),
      );
    case "factor": {
      if (recovery)
        return show(
          "Save your recovery code",
          <>
            <p>
              Two-step verification is enabled. Keep this single-use code
              somewhere private in case you lose your authenticator.
            </p>
            <pre>{recovery}</pre>
            <button className="primary" onClick={close}>
              Done
            </button>
          </>,
        );
      if (!w.factor && !pair)
        return show(
          "Two-step verification",
          <p>Preparing your authenticator…</p>,
        );
      return form(
        "Two-step verification",
        <>
          {pair ? (
            <>
              <p>
                Scan this code in your authenticator app or enter the key
                manually.
              </p>
              <img alt="Authenticator setup code" width="210" src={pair.qr} />
              <code>{pair.secret}</code>
            </>
          ) : (
            <p>
              Confirm your password and a fresh authenticator code to turn off
              two-step verification.
            </p>
          )}
          <Field label="Current password" type="password" name="password" />
          <Field label="Authenticator code" name="otp" />
        </>,
        w.factor ? "Turn off" : "Turn on",
        async (v) => {
          const r = await run("factor", v, "", true);
          if (r?.recovery) setRecovery(r.recovery);
          else if (r) {
            close();
            notify("Two-step verification disabled");
          }
        },
      );
    }
    case "password":
      return form(
        "Set password",
        <>
          {w.hasPassword && (
            <Field label="Current password" name="current" type="password" />
          )}
          <Field
            label="New password"
            name="password"
            type="password"
            placeholder="At least 10 characters"
          />
        </>,
        "Update password",
        (v) => action("password", v),
      );
    case "reset":
      return form(
        "Reset demo",
        <p>
          This removes your changes to the sample workspace and restores the
          original employees.
        </p>,
        "Reset demo",
        () => action("reset", {}, "Demo restored"),
      );
    case "employee":
      return form(
        p ? "Edit employee" : "Add employee",
        <>
          <div className="formGrid">
            <Field label="Full name" name="name" value={p?.name} autoFocus />
            <Field
              label="Work email"
              name="email"
              type="email"
              value={p?.email}
            />
            <Field label="Job title" name="job" value={p?.job} />
            <Field
              label="Department"
              name="dept"
              value={p?.dept}
              list="depts"
            />
            <datalist id="depts">
              {[...new Set(active.map((p) => p.dept))].map((d) => (
                <option key={d}>{d}</option>
              ))}
            </datalist>
            <Field
              label="Start date"
              type="date"
              name="start"
              value={p?.start || today}
            />
            <Select
              label="Account role"
              name="role"
              options={
                p === me ? [me.role] : owner ? roles.slice(1) : roles.slice(2)
              }
              value={p?.role || "Employee"}
            />
            <Select
              label="Reports to"
              name="manager"
              value={p?.manager || ""}
              options={[
                ["", "No manager"],
                ...options(active.filter((x) => p !== x)),
              ]}
            />
            <Field
              label="Location"
              name="location"
              optional
              value={p?.location}
            />
          </div>
          <details>
            <summary>
              Personal and job details
              <Plus />
            </summary>
            <div className="formGrid">
              <Field name="phone" label="Phone" optional value={p?.phone} />
              <Field
                name="birth"
                label="Date of birth"
                type="date"
                max={today}
                optional
                value={p?.birth}
              />
              <Field
                name="emergency"
                label="Emergency contact"
                optional
                value={p?.emergency}
              />
              {owner && (
                <Field
                  name="salary"
                  label="Compensation"
                  optional
                  value={p?.salary}
                />
              )}
              <Field
                name="custom"
                label="Custom field"
                placeholder="Equipment, ID or other details"
                optional
                value={p?.custom}
              />
              <Field
                name="balance"
                label="Annual leave allowance"
                optional
                type="number"
                min={0}
                max={366}
                value={p?.balance}
              />
            </div>
          </details>
          <label className="checkline">
            <input
              name="contractor"
              defaultChecked={p?.contractor}
              type="checkbox"
            />
            Contractor
          </label>
          {!p && !w.demo && (
            <label className="checkline">
              <input type="checkbox" name="invite" />
              Create a private invitation
            </label>
          )}
        </>,
        p ? "Save changes" : "Add employee",
        (v) =>
          action(
            "employee",
            {
              ...v,
              id: p?.id,
              contractor: !!v.contractor,
              balance: v.balance || undefined,
            },
            p ? "Employee updated" : "Employee added",
          ),
        true,
      );
    case "person":
      if (p)
        return show(
          "Employee profile",
          <>
            <div className="between block">
              <Identity p={p} size={50} />
              <Badge>{status(w, p, today)}</Badge>
            </div>
            <dl>
              {Object.entries({
                "Work email": p.email,
                Department: p.dept,
                Role: p.role,
                "Start date": dateText(p.start, true),
                Manager: w.people.find((x) => x.id === p.manager)?.name,
                Location: p.location,
                Phone: p.phone,
                Birthday: p.birth && dateText(p.birth, true),
                Emergency: p.emergency,
                Compensation: p.salary,
                Other: p.custom,
                "Annual leave":
                  canLead(me, p) || me === p
                    ? available(w, p, "Annual leave", today) + " days left"
                    : undefined,
              }).map(([k, v]) =>
                v ? (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            <div className="actions wrap">
              {admin &&
                p !== me &&
                (owner || !["Owner", "Admin"].includes(p.role)) && (
                  <>
                    <button onClick={() => open("archive", p.id)}>
                      {p.archived ? "Restore" : "Archive"}
                    </button>
                    {!p.archived && (
                      <button onClick={() => open("invite", p.id)}>
                        <Mail />
                        Invite
                      </button>
                    )}
                  </>
                )}
              {admin &&
              (owner ||
                p.role === "Employee" ||
                p.role === "Manager" ||
                p === me) ? (
                <button
                  className="primary"
                  onClick={() => open("employee", p.id)}
                >
                  Edit employee
                </button>
              ) : me === p ? (
                <button onClick={() => open("profile")}>Edit profile</button>
              ) : null}
            </div>
          </>,
        );
      break;
    case "archive":
      if (p)
        return form(
          p.archived ? "Restore employee" : "Archive employee",
          <p>
            {p.archived
              ? "Return " + p.name + " to the active directory?"
              : "Remove " +
                p.name +
                " from the active team and revoke their access? Their records will be kept."}
          </p>,
          p.archived ? "Restore" : "Archive",
          () => action("archive", { id: p.id }),
        );
      break;
    case "invite": {
      const list = active.filter(
        (x) => x !== me && (owner || !["Admin", "Owner"].includes(x.role)),
      );
      if (w.demo)
        return show(
          "Invite your team",
          <>
            <p>
              Demo invitations are disabled to keep sample data private. In your
              workspace you can invite employees with a single-use link or
              email.
            </p>
            <a href="/signup" className="btn primary">
              Create workspace
              <ArrowRight />
            </a>
          </>,
        );
      if (!list.length)
        return show(
          "Invite your team",
          <Empty action="Add employee" click={() => open("employee")}>
            Add an employee before creating an invitation.
          </Empty>,
        );
      return form(
        "Invite employee",
        <>
          {people("Recipient", list, p?.id || list[0].id)}
          <small>
            Invitation links expire in three days. Creating a new link replaces
            the previous one.
          </small>
        </>,
        w.links.mail ? "Send invitation" : "Create invitation",
        (v) => action("invite", { id: v.person }, "Invitation created"),
      );
    }
    case "link":
      return show(
        "Private invitation",
        <>
          <p>
            Share this link only with the intended employee. It can be used once
            within three days.
          </p>
          <input
            value={link}
            readOnly
            onClick={(e) => e.currentTarget.select()}
          />
          <button
            className="primary block"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                notify("Invitation copied");
              } catch {
                setError("Select the link above and copy it manually.");
              }
            }}
          >
            <ClipboardCopy />
            Copy link
          </button>
        </>,
      );
    case "org": {
      const branch = (p: Person): ReactNode => (
        <div key={p.id} className="branch">
          <button className="plain" onClick={() => open("person", p.id)}>
            <Identity p={p} />
          </button>
          {active.filter((x) => x.manager === p.id).map(branch)}
        </div>
      );
      return show(
        "Organization chart",
        <div className="tree">
          {active.filter((x) => !x.manager).map(branch)}
        </div>,
        true,
      );
    }
    case "import":
      return form(
        "Import employees",
        <>
          <p>
            Choose a CSV or Excel workbook with up to 500 rows. The first sheet
            should follow the template below. A matching email with a balance
            updates the existing allowance.
          </p>
          <a href="/employees.csv" download className="link">
            Download CSV template <Download />
          </a>
          <label>
            Employee spreadsheet
            <input type="file" required name="file" accept=".csv,.xlsx" />
          </label>
        </>,
        "Import employees",
        async (_, el) => {
          const file = new FormData(el).get("file") as File;
          if (file.size > 2e6) throw new Error("Choose a file under 2 MB.");
          let rows: string[][];
          if (file.name.toLowerCase().endsWith(".csv")) {
            const Papa = (await import("papaparse")).default;
            const result = Papa.parse<string[]>(await file.text(), {
              skipEmptyLines: "greedy",
            });
            if (result.errors.length)
              throw new Error("Check your CSV column separators and quotes.");
            rows = result.data;
          } else {
            const Excel = (await import("exceljs")).default;
            const book = new Excel.Workbook();
            await book.xlsx.load(await file.arrayBuffer());
            rows = [];
            book.worksheets[0].eachRow((row) => {
              const cells: string[] = [];
              row.eachCell((cell, i) => {
                cells[i - 1] =
                  cell.value instanceof Date ? iso(cell.value) : cell.text;
              });
              rows.push(cells);
            });
          }
          const head = rows.shift()?.map((s) => s.trim().toLowerCase());
          if (
            !head ||
            !["name", "email", "dept", "job"].every((s) => head.includes(s))
          )
            throw new Error("Required columns are name, email, dept and job.");
          await action(
            "import",
            {
              rows: rows.map((r) => {
                const v = Object.fromEntries(
                  head.map((h, i) => [h, r[i]?.trim() || ""]),
                );
                return {
                  name: v.name,
                  email: v.email,
                  dept: v.dept,
                  job: v.job,
                  start: v.start || today,
                  balance: v.balance || undefined,
                  location: v.location,
                };
              }),
            },
            "Employees imported",
          );
        },
      );
    case "leave":
      return form(
        "Request leave",
        <>
          {people("Employee")}
          <Select
            name="type"
            label="Leave type"
            options={w.policies.map((t) => [
              t.name,
              t.name +
                " · " +
                available(
                  w,
                  active.find((p) => p.id === person) || me,
                  t.name,
                  today,
                ) +
                " days left",
            ])}
          />
          <div className="formGrid">
            <Field type="date" label="First day" name="start" value={today} />
            <Field type="date" label="Last day" name="end" value={today} />
          </div>
          <small>Weekends and location holidays are excluded.</small>
          <label>
            Note (optional)
            <textarea name="note" maxLength={600} />
          </label>
        </>,
        "Submit request",
        (v) => action("leave", v, "Leave request submitted"),
      );
    case "holiday":
      return form(
        "Add holiday",
        <>
          <Field name="name" label="Holiday name" />
          <Field name="date" label="Date" type="date" value={today} />
          <Field
            name="location"
            label="Location"
            optional
            placeholder="All locations"
          />
        </>,
        "Add holiday",
        (v) => action("holiday", v),
      );
    case "policy": {
      const policy = w.policies.find((a) => a.name === record);
      return form(
        "Leave policy",
        <>
          <label>
            Leave type
            <input
              name="name"
              required
              readOnly={!!policy}
              defaultValue={policy?.name}
            />
          </label>
          <Field
            name="days"
            label="Days per calendar year"
            type="number"
            min={0}
            max={366}
            value={policy?.days}
          />
          <label className="checkline">
            <input
              name="monthly"
              type="checkbox"
              defaultChecked={policy?.monthly}
            />
            Accrue monthly in whole days
          </label>
        </>,
        "Save policy",
        (v) => action("policy", { ...v, monthly: !!v.monthly }),
      );
    }
    case "template":
    case "flow": {
      const items = w.templates.find((t) => t.kind === kind)!.items,
        template = modal === "template",
        list = team.filter((p) => canLead(me, p));
      if (!template && !list.length)
        return show(
          "Start checklist",
          <Empty>You don’t have any direct reports yet.</Empty>,
        );
      return form(
        template ? "Checklist templates" : "Start checklist",
        <>
          <Select
            label="Checklist type"
            name="kind"
            options={["Onboarding", "Offboarding"]}
            onChange={choose}
          />
          {template ? (
            <label>
              One task per line
              <textarea
                key={kind}
                rows={8}
                required
                name="items"
                defaultValue={items.join("\n")}
              />
            </label>
          ) : (
            <>
              {people(
                "Employee",
                list,
                list.find((p) => p !== me)?.id || me.id,
              )}
              {items.map((name, i) => (
                <div key={kind + i} className="taskform">
                  <Field
                    name={"task" + i}
                    label={"Task " + (i + 1)}
                    value={name}
                  />
                  <div className="formGrid">
                    <Select
                      label="Assignee"
                      name={"owner" + i}
                      options={[["", "Selected employee"], ...options()]}
                    />
                    <Field
                      label="Due date"
                      type="date"
                      name={"due" + i}
                      value={add(today, i + 1)}
                    />
                  </div>
                </div>
              ))}
            </>
          )}
        </>,
        template ? "Save template" : "Start checklist",
        (v) =>
          template
            ? action("template", {
                kind,
                items: v.items
                  .split("\n")
                  .map((t) => t.trim())
                  .filter(Boolean),
              })
            : action(
                "flow",
                {
                  kind,
                  person: v.person,
                  tasks: items.map((_, i) => ({
                    name: v["task" + i],
                    due: v["due" + i],
                    owner: v["owner" + i] || v.person,
                  })),
                },
                "Checklist started",
              ),
        !template,
      );
    }
    case "document":
      return form(
        "Add document",
        <>
          <Field name="name" label="Document title" />
          <div className="formGrid">
            <Field name="folder" label="Folder" value="General" />
            <Select
              name="person"
              label="Share with"
              options={admin ? [["", "Company"], ...options()] : options([me])}
            />
          </div>
          <label>
            Upload file · up to 5 MB
            <input
              type="file"
              name="upload"
              accept=".pdf,.txt,.docx,.xlsx,.csv,.png,.jpg,.jpeg"
            />
          </label>
          <label>
            Or write a document
            <textarea
              name="body"
              rows={4}
              placeholder="Type a policy or agreement"
              maxLength={30000}
            />
          </label>
          <button
            type="button"
            onClick={(e) => {
              const field = e.currentTarget.form!.elements.namedItem(
                "body",
              ) as HTMLTextAreaElement;
              field.value =
                "I acknowledge that I have received and reviewed the policies of " +
                w.name +
                ". I will contact my manager if I have questions.";
            }}
          >
            Use acknowledgment template
          </button>
          <Field
            name="expires"
            label="Expiry date (optional)"
            optional
            type="date"
          />
          <label className="checkline">
            <input name="sign" type="checkbox" />
            Request signature from the selected employee
          </label>
        </>,
        "Save document",
        async (v, el) => {
          const file = new FormData(el).get("upload") as File;
          if (file.size > 5242880) throw new Error("The file exceeds 5 MB.");
          const encoded = file.size
            ? await new Promise<string>((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result).split(",")[1]);
                r.onerror = reject;
                r.readAsDataURL(file);
              })
            : "";
          await action(
            "document",
            { ...v, file: encoded, filename: file.name, sign: !!v.sign },
            "Document saved",
          );
        },
      );
    case "doc": {
      const d = w.docs.find((x) => x.id === record);
      if (!d) break;
      const body = (
        <>
          <p>
            {d.folder} · {dateText(d.created, true)}
          </p>
          {d.body && <p className="paper">{d.body}</p>}
          <button
            type="button"
            onClick={() =>
              run("download", { id: d.id }, "Document downloaded", true)
            }
          >
            <Download />
            {d.filename || "Download document"}
          </button>
          {d.signed && (
            <p>
              Signed by {d.signed} · {dateText(d.signedAt!, true)} at{" "}
              {d.signedAt!.slice(11, 16)} UTC
            </p>
          )}
        </>
      );
      return d.sign && !d.signed && d.person === me.id
        ? form(
            d.name,
            <>
              {body}
              <Field
                label={"Type your full name to sign · " + me.name}
                name="name"
              />
              <label className="checkline">
                <input required type="checkbox" />
                I’ve read this document and agree to sign it electronically.
              </label>
            </>,
            "Sign document",
            (v) =>
              action("sign", { id: d.id, name: v.name }, "Document signed"),
          )
        : show(d.name, body);
    }
    case "goal":
      return form(
        "Set a goal",
        <>
          {people("Employee")}
          <Field label="Goal" name="name" />
          <Field
            label="Due date"
            name="due"
            type="date"
            value={add(today, 30)}
          />
        </>,
        "Create goal",
        (v) => action("goal", v),
      );
    case "progress": {
      const g = w.goals.find((g) => g.id === record);
      if (!g) break;
      return form(
        "Update goal",
        <>
          <p>{g.name}</p>
          <Field
            label="Progress (%)"
            name="progress"
            type="number"
            min={0}
            max={100}
            value={g.progress}
          />
          {g.person !== me.id && (
            <>
              <Field
                name="rating"
                label="Manager rating (0 for unrated)"
                type="number"
                min={0}
                max={5}
                value={g.rating}
              />
              <label>
                Feedback
                <textarea name="feedback" defaultValue={g.feedback} />
              </label>
            </>
          )}
        </>,
        "Save progress",
        (v) => action("progress", { ...v, id: g.id }),
      );
    }
    case "export":
      return form(
        "Export report",
        <>
          <Select
            name="report"
            label="CSV report"
            options={[
              "Employees",
              "Leave requests",
              "Leave balances",
              "Attendance",
              "Onboarding",
              "Activity log",
            ]}
            value={pageReport()}
          />
          <small>
            Reports include all available dates in UTC. Compensation is
            excluded.
          </small>
        </>,
        "Download CSV",
        async (v) => {
          const Papa = (await import("papaparse")).default;
          const r = await run("export", v, "Report exported");
          if (!r?.view) return;
          const name = (id: string) => w.people.find((p) => p.id === id)?.name;
          const rows =
            v.report === "Employees"
              ? active.map((p) => ({
                  name: p.name,
                  email: p.email,
                  job: p.job,
                  dept: p.dept,
                  start: p.start,
                  location: p.location,
                  status: status(w, p, today),
                }))
              : v.report === "Leave requests"
                ? w.leaves.map((l) => ({ ...l, person: name(l.person) }))
                : v.report === "Leave balances"
                  ? active.map((p) => ({
                      name: p.name,
                      email: p.email,
                      ...Object.fromEntries(
                        w.policies.map((t) => [
                          t.name,
                          available(w, p, t.name, today),
                        ]),
                      ),
                    }))
                  : v.report === "Attendance"
                    ? w.shifts.map((s) => ({
                        name: name(s.person),
                        start: s.start,
                        end: s.end,
                        hours: hours(s, Date.now()).toFixed(2),
                      }))
                    : v.report === "Onboarding"
                      ? w.flows.flatMap((f) =>
                          f.tasks.map((t) => ({
                            name: name(f.person),
                            checklist: f.kind,
                            task: t.name,
                            owner: name(t.owner),
                            due: t.due,
                            complete: t.done,
                          })),
                        )
                      : w.events;
          saveAs(
            v.report + ".csv",
            "\ufeff" +
              Papa.unparse<Record<string, unknown>>(rows, {
                escapeFormulae: true,
              }),
            "text/csv;charset=utf-8",
          );
        },
      );
    case "backup":
      return form(
        "Export workspace",
        <p>
          This file contains confidential employee information and documents.
          Keep it in a private location. Login credentials are excluded.
        </p>,
        "Download JSON",
        () => action("backup", {}, "Workspace exported"),
      );
    case "plan": {
      const [plan, year] = record.split(" "),
        annual = !!year;
      if (w.links.subscribed)
        return form(
          "Manage subscription",
          <p>
            Open your Stripe billing portal to review payment details or manage
            the subscription.
          </p>,
          "Open portal",
          () => run("portal"),
        );
      if (plan === "Enterprise")
        return show(
          "Enterprise",
          <p>
            Enterprise is planned for larger teams. Custom agreements are not
            available in this preview.
          </p>,
        );
      if (!w.demo && plan !== "Start" && !w.links.payments)
        return show(
          "Billing setup required",
          <p>
            Connect Stripe in your server settings to accept payments. You can
            continue on the free plan or use the interactive billing demo.
          </p>,
        );
      return form(
        plan + " plan",
        <>
          <h2>
            ${bill(w, plan as Plan, annual)} / {annual ? "year" : "month"}
          </h2>
          <p>
            {w.demo
              ? "This will change your demo plan only. No card will be charged."
              : plan === "Start"
                ? "Choosing Start will end any active trial."
                : "The price is based on the current team size. Confirm billing details in Stripe."}
          </p>
        </>,
        w.demo
          ? "Confirm demo plan"
          : plan === "Start"
            ? "Choose Start"
            : "Continue to Stripe",
        () => action("plan", { plan, annual }, "Plan updated"),
      );
    }
    case "notifications": {
      const reminders = [
        ...(w.hiring?.meetings || [])
          .filter((m) => m.panel.includes(me.id) && live(m))
          .map((m) => [m.round, stamp(m.start), "recruiting"]),
        ...w.flows.flatMap((f) =>
          f.tasks
            .filter((t) => t.owner === me.id && !t.done)
            .map((t) => [t.name, "Due " + dateText(t.due, true), "onboarding"]),
        ),
        ...w.docs
          .filter((d) => d.expires && d.expires <= add(today, 30))
          .map((d) => [
            d.name,
            "Expires " + dateText(d.expires, true),
            "documents",
          ]),
      ];
      return show(
        "Notifications",
        <>
          {reminders.map(([title, sub, dest], i) => (
            <button key={i} className="listRow" onClick={() => go(dest)}>
              <div>
                {title}
                <small>{sub}</small>
              </div>
              <ChevronRight />
            </button>
          ))}
          {w.events.slice(0, 12).map((e, i) => (
            <div key={i} className="listRow">
              <div>
                {e.text}
                <small>
                  {e.actor} · {dateText(e.at)}
                </small>
              </div>
            </div>
          ))}
          {!reminders.length && !w.events.length && (
            <Empty>You’re all caught up.</Empty>
          )}
        </>,
      );
    }
    case "ask":
      return show(
        "HR assistant",
        <>
          <p>
            Search company policy text or check your annual leave balance.
            Questions and answers are logged for workspace administrators.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await run("ask", values(e.currentTarget), "", true);
              if (r?.answer) reply(r.answer);
            }}
          >
            <Field
              name="question"
              label="Your question"
              placeholder="What are our working hours?"
              autoFocus
            />
            <Submit label="Find answer" busy={busy} />
          </form>
          {answer && <p className="paper">{answer}</p>}
        </>,
      );
    case "help":
      return show(
        "Help & support",
        <>
          {[
            [
              "How do I invite a teammate?",
              "Add a record in Employees, then choose Invite. The private link is valid for three days. This is disabled in the demo.",
            ],
            [
              "How do leave balances work?",
              "Allowances reset each calendar year. Pending and approved requests reserve working days. Saturdays, Sundays and company holidays are excluded.",
            ],
            [
              "How do I import a spreadsheet?",
              "Use Employees → Import. Download the template and use one row per person, with dates in YYYY-MM-DD format.",
            ],
            [
              "Who can see private files?",
              "Only the named employee and workspace administrators can access personal files. Company files are visible to everyone.",
            ],
            [
              "How do I contact HR?",
              "Open Employees and search for the People department or your manager.",
            ],
          ].map(([k, v]) => (
            <details key={k}>
              <summary>
                {k}
                <Plus />
              </summary>
              <p>{v}</p>
            </details>
          ))}
          <a className="btn block" href="/">
            Insight home
            <ArrowRight />
          </a>
        </>,
      );
  }
  return show("Unavailable", <p>This record is no longer available.</p>);
  function pageReport() {
    return location.pathname.endsWith("attendance")
      ? "Attendance"
      : "Employees";
  }
}
