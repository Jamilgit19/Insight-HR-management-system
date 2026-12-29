import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { handle } from "@/lib/actions";
import { Fault, check } from "@/lib/storage";
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    const base = process.env.APP_URL || origin || req.nextUrl.origin;
    check(
      req.headers.get("x-insight") === "workspace" &&
        (!origin || origin === base) &&
        new URL(base).host === req.headers.get("host"),
    );
    check(
      Number(req.headers.get("content-length") || 0) < 7500000,
      "Request too large.",
      413,
    );
    const input = await req.json(),
      demo = input.demo === true,
      cookie = demo ? "insight_demo" : "insight_session";
    check(!demo || !["signup", "login", "join"].includes(input.action));
    const { session, mail, ...data } = await handle(
      input,
      req.cookies.get(cookie)?.value || "",
      demo,
      base,
    );
    if (mail) {
      try {
        const r = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + process.env.RESEND_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...mail, from: process.env.MAIL_FROM }),
          signal: AbortSignal.timeout(7000),
        });
        data.message = r.ok
          ? "Email sent."
          : "Saved, but email delivery failed.";
      } catch {
        data.message = "Saved, but email delivery failed.";
      }
    }
    const res = NextResponse.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
    if (session !== undefined)
      res.cookies.set(cookie, session, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: session ? 604800 : 0,
        secure: base.startsWith("https:"),
      });
    return res;
  } catch (e) {
    if (e instanceof Fault)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError)
      return NextResponse.json(
        {
          error: e.issues
            .map((i) => i.path.join(".") + " · " + i.message)
            .join(", ")
            .slice(0, 250),
        },
        { status: 400 },
      );
    // Keep raw connection strings, query parameters and HR data out of logs.
    const code = e instanceof Error && "code" in e ? String(e.code) : "";
    const reason = e instanceof Error ? e.message : "";
    console.error("Workspace request failed", {
      code: /^[A-Z0-9_]{3,50}$/.test(code) ? code : "UNKNOWN",
      category: /timeout|timed out/i.test(reason)
        ? "timeout"
        : /tenant or user not found/i.test(reason)
          ? "pooler tenant"
          : /password authentication/i.test(reason)
            ? "database login"
            : /certificate/i.test(reason)
              ? "TLS certificate"
              : /permission denied/i.test(reason)
                ? "database permissions"
                : "other",
    });
    return NextResponse.json(
      {
        error:
          "Could not complete this request. Check your details and try again.",
      },
      { status: 500 },
    );
  }
}
