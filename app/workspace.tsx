"use client";
import { useEffect, useRef, useState } from "react";
import { type View } from "@/lib/model";
import { HR, api, saveAs, type Context } from "./ui";
import { pages, Shell } from "./dashboard";
import { Pages } from "./pages";
import { Modals } from "./modals";
export default function Workspace({
  demo,
  initial,
}: {
  demo: boolean;
  initial: string;
}) {
  const [w, set] = useState<View>(),
    [page, change] = useState(
      pages.some((p) => p[0] === initial) ? initial : "dashboard",
    ),
    [modal, show] = useState(""),
    [record, id] = useState(""),
    [msg, note] = useState(""),
    [error, err] = useState(""),
    [busy, start] = useState(false),
    [link, setLink] = useState("");
  const loading = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const notify = (s: string) => {
    note(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => note(""), 3400);
  };
  const open = (name: string, key = "") => {
    err("");
    show(name);
    id(key);
  };
  const close = () => open("");
  const go = (p: string) => {
    close();
    change(p);
    window.history.pushState({}, "", (demo ? "/demo/" : "/app/") + p);
    window.scrollTo(0, 0);
  };
  const run: Context["run"] = async (
    action,
    data = {},
    text = "",
    stay = false,
  ) => {
    if (loading.current) return;
    loading.current = true;
    start(true);
    err("");
    try {
      const r = await api(action, data, demo);
      if (action === "logout") {
        location.replace("/");
        return;
      }
      if (r.url) {
        location.assign(r.url);
        return;
      }
      if (r.view) set(r.view);
      if (r.link) {
        setLink(r.link);
        open("link");
      } else if (!stay) close();
      if (r.download)
        saveAs(
          r.download.name,
          Uint8Array.from(atob(r.download.data), (c) => c.charCodeAt(0)),
          "application/octet-stream",
        );
      if (r.backup)
        saveAs(
          "insight-export.json",
          JSON.stringify(r.backup),
          "application/json",
        );
      if (r.message || text) notify(r.message || text);
      return r;
    } catch (e) {
      const info = (e as Error).message;
      if (!demo && info === "Please sign in again.") location.replace("/login");
      else err(info);
    } finally {
      start(false);
      loading.current = false;
    }
  };
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    run("state", {}, "", true).then((r) => {
      if (r && params.get("open"))
        open(params.get("open")!, params.get("id") || "");
    });
    function pop() {
      close();
      change(location.pathname.split("/")[2] || "dashboard");
    }
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("search");
      }
    }
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (!w || modal) return;
    const refresh = () => {
      if (!document.hidden && !loading.current) run("state", {}, "", true);
    };
    const handle = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(handle);
      window.removeEventListener("focus", refresh);
    };
  }, [!!w, modal]);
  if (!w)
    return (
      <div className="loading">
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={() => location.reload()}>Try again</button>
          </>
        ) : (
          <>
            <span>Loading workspace…</span>
            <div />
            <div />
            <div />
          </>
        )}
      </div>
    );
  const me = w.people.find((p) => p.id === w.me)!,
    active = w.people.filter((p) => !p.archived);
  return (
    <HR.Provider
      value={{
        me,
        w,
        active,
        today: w.now.slice(0, 10),
        admin: ["Owner", "Admin"].includes(me.role),
        owner: me.role === "Owner",
        page,
        modal,
        record,
        error,
        busy,
        run,
        open,
        close,
        go,
        notify,
      }}
    >
      <Shell>
        <Pages key={page} />
      </Shell>
      {modal ? (
        <Modals key={modal + record} error={error} link={link} msg={msg} />
      ) : error ? (
        <button className="toast danger" role="alert" onClick={() => err("")}>
          {error} ×
        </button>
      ) : msg ? (
        <div className="toast" role="status">
          {msg}
        </div>
      ) : null}
    </HR.Provider>
  );
}
