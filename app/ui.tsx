"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { ArrowRight, X, ChevronDown, LoaderCircle } from "lucide-react";
import { plans, type Person, type View } from "@/lib/model";
export type Payload = Record<string, unknown>;
export type Result = {
  createdId?: string;
  needCode?: boolean;
  setup?: { qr: string; secret: string };
  recovery?: string;
  view?: View;
  error?: string;
  link?: string;
  message?: string;
  answer?: string;
  companies?: { id: string; name: string }[];
  url?: string;
  download?: { data: string; name: string };
  backup?: unknown;
};
export const api = async (
  action: string,
  data: Payload = {},
  demo = false,
): Promise<Result> => {
  const res = await fetch("/api/workspace", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-insight": "workspace" },
    body: JSON.stringify({ ...data, action, demo }),
  });
  const r = await res.json();
  if (!res.ok)
    throw new Error(r.error || "Something went wrong. Please try again.");
  return r;
};
export type Context = {
  w: View;
  me: Person;
  admin: boolean;
  owner: boolean;
  today: string;
  page: string;
  active: Person[];
  busy: boolean;
  modal: string;
  record: string;
  go: (page: string) => void;
  open: (modal: string, id?: string) => void;
  close: () => void;
  run: (
    action: string,
    data?: Payload,
    msg?: string,
    stay?: boolean,
  ) => Promise<Result | undefined>;
  notify: (msg: string) => void;
  preview?: boolean;
};
export const HR = createContext<Context>(null!);
export const useHR = () => useContext(HR);
export function Logo() {
  return (
    <a href="/" className="logo" aria-label="Insight home">
      <svg
        viewBox="0 0 40 40"
        width="37"
        height="37"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="logoPaint" x2="0" y2="1">
            <stop stopColor="#ffead5" />
            <stop offset="1" stopColor="#ffb170" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="9" fill="url(#logoPaint)" />
        <path d="M5 21a15 15 0 1 1 30 0Z" fill="#ff660a" />
        <circle cx="20" cy="20" r="6" fill="#fff6e8" />
        <circle cx="20" cy="20" r="3.7" fill="#211e1b" />
        <path
          d="M5 23.4h9m12 0h9M5 27.4h30M5 31.4h30M7 35h26"
          stroke="#ff690d"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span>
        In<b>sight</b>
      </span>
    </a>
  );
}
export function Avatar({ p, size = 34 }: { p?: Person; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.36 };
  if (p?.portrait)
    return (
      <img
        alt=""
        className="avatar"
        src={"/portraits/" + p.portrait + ".jpg"}
        style={style}
      />
    );
  return (
    <span className="avatar initials" style={style}>
      {p?.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function Identity({
  p,
  sub,
  size = 34,
}: {
  p: Person;
  sub?: string;
  size?: number;
}) {
  return (
    <div className="identity">
      <Avatar p={p} size={size} />
      <div>
        <strong>{p.name}</strong>
        <small>{sub ?? p.job}</small>
      </div>
    </div>
  );
}
export function Badge({ children }: { children: string }) {
  return (
    <span className={"badge " + children.toLowerCase().replaceAll(" ", "-")}>
      {children}
    </span>
  );
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      aria-label={title}
    >
      <div className="dialogInner">
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Field({
  label,
  name,
  type = "text",
  value,
  optional = false,
  placeholder,
  list,
  autoFocus,
  min,
  max,
}: {
  label: string;
  name: string;
  type?: string;
  value?: string | number;
  optional?: boolean;
  placeholder?: string;
  list?: string;
  autoFocus?: boolean;
  min?: string | number;
  max?: string | number;
}) {
  return (
    <label>
      {label}
      <input
        autoFocus={autoFocus}
        type={type}
        name={name}
        defaultValue={value}
        required={!optional}
        placeholder={placeholder}
        list={list}
        min={min}
        max={max}
        minLength={type === "password" ? 10 : undefined}
        maxLength={type === "password" ? 128 : 160}
      />
    </label>
  );
}
export function Select({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: (string | [string, string])[];
  value?: string;
  onChange?: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <span className="select">
        <select
          name={name}
          defaultValue={value}
          onChange={(e) => onChange?.(e.target.value)}
        >
          {options.map((o) =>
            typeof o === "string" ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ),
          )}
        </select>
        <ChevronDown />
      </span>
    </label>
  );
}
export const values = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
export function Submit({
  label = "Save changes",
  busy,
}: {
  label?: string;
  busy?: boolean;
}) {
  return (
    <button type="submit" disabled={busy} className="primary">
      {busy && <LoaderCircle className="spin" />}
      {label}
    </button>
  );
}
export function Empty({
  children,
  action,
  click,
}: {
  children: ReactNode;
  action?: string;
  click?: () => void;
}) {
  return (
    <div className="empty">
      {children}
      {action && (
        <button onClick={click}>
          {action}
          <ArrowRight />
        </button>
      )}
    </div>
  );
}
export function saveAs(name: string, data: BlobPart, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export function PriceCards({
  annual,
  select,
  current,
}: {
  annual: boolean;
  select?: (plan: string) => void;
  current?: string;
}) {
  return (
    <div className="priceGrid">
      {plans.map((p, i) => (
        <article className={"card " + (i === 1 ? "highlight" : "")} key={p}>
          <h3>{p}</h3>
          <h2>
            {i === 0
              ? "Free"
              : (i === 3 ? "From " : "") +
                "$" +
                [0, 6, 12, 18][i] * (annual ? 10 : 1)}
          </h2>
          <p>
            {i
              ? "per employee / " + (annual ? "year" : "month")
              : "up to 10 employees"}
          </p>
          <small>
            {i
              ? "$" + [0, 59, 149, 500][i] * (annual ? 10 : 1) + " minimum"
              : "No credit card"}
          </small>
          <p>
            {
              [
                "Directory, onboarding, leave and documents.",
                "Add attendance, custom fields and reports.",
                "Add performance reviews and higher usage limits.",
                "Custom terms and onboarding support.",
              ][i]
            }
          </p>
          {select ? (
            <button disabled={current === p} onClick={() => select(p)}>
              {current === p
                ? "Current plan"
                : i === 3
                  ? "Plan details"
                  : "Choose " + p}
            </button>
          ) : (
            <a
              href={i === 3 ? "#faq" : "/signup"}
              className={"btn " + (i === 1 ? "primary" : "")}
            >
              {i === 3 ? "Learn more" : "Start free"}
              <ArrowRight />
            </a>
          )}
        </article>
      ))}
    </div>
  );
}
