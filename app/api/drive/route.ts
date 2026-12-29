import { NextRequest, NextResponse } from "next/server";
import { check, Fault } from "@/lib/storage";
import { authorizedFolder, driveRead } from "@/lib/drive";
import { z } from "zod";
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    check(
      origin &&
        req.headers.get("x-insight") === "workspace" &&
        new URL(origin).host === req.headers.get("host") &&
        (!process.env.APP_URL || process.env.APP_URL === origin),
    );
    const input = z
      .object({
        job: z.string().min(1).max(150),
        file: z
          .string()
          .regex(/^[a-zA-Z0-9_-]{5,180}$/)
          .optional(),
        page: z.string().max(4000).optional(),
      })
      .parse(await req.json());
    const folder = await authorizedFolder(
      req.cookies.get("insight_session")?.value || "",
      input.job,
    );
    return NextResponse.json(await driveRead(folder, input.file, input.page), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Fault
            ? e.message
            : "Drive unavailable. Check server credentials and folder sharing.",
      },
      { status: e instanceof Fault ? e.status : 502 },
    );
  }
}
