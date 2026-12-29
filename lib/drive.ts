import { GoogleAuth } from "google-auth-library";
import { check, Fault, transaction, read, digest } from "./storage";

export function driveReady(org: string) {
  return (
    process.env.INSIGHT_DRIVE_ORG === org &&
    !!process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
}
export async function authorizedFolder(session: string, job: string) {
  return transaction(async (q) => {
    const [ticket] = await q(
      "SELECT org,person FROM tickets WHERE keyhash=? AND kind='session' AND expires>?",
      [digest(session), new Date().toISOString()],
    );
    check(ticket, "Sign in to read Drive files.", 401);
    const w = await read(q, ticket.org),
      me = w.people.find((p) => p.id === ticket.person && !p.archived);
    check(
      !w.demo &&
        me &&
        ["Owner", "Admin"].includes(me.role) &&
        driveReady(ticket.org),
    );
    const folder = w.hiring?.jobs.find(
      (j) => j.id === job && !j.closed,
    )?.folder;
    check(
      folder && /^[A-Za-z0-9_-]{10,150}$/.test(folder),
      "Choose a connected job folder.",
      400,
    );
    return folder;
  });
}
const drive = "https://www.googleapis.com/drive/v3/files";
const native = "application/vnd.google-apps.document";
const types: Record<string, string> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "text/plain": "txt",
  [native]: "txt",
};
const limit = 5 * 1024 * 1024;
type Entry = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  trashed?: boolean;
};
function info(f: Entry) {
  const ext = Object.hasOwn(types, f.mimeType) ? types[f.mimeType] : "";
  const name = ext
    ? f.name
        .replace(/[/\\]/g, "-")
        .replace(/\.(docx|txt|pdf)$/i, "")
        .slice(0, 110) +
      "." +
      ext
    : f.name;
  return {
    id: f.id,
    name,
    issue: !ext
      ? "Unsupported file type"
      : Number(f.size) > limit
        ? "File exceeds 5 MB"
        : "",
  };
}
let auth: GoogleAuth | undefined;
export async function driveRead(
  folder: string,
  file?: string,
  page?: string,
  request?: typeof fetch,
) {
  if (!request) {
    auth ??= new GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/drive.readonly"],
    });
    const token = await auth.getAccessToken();
    check(token, "Drive credentials are unavailable.", 503);
    request = (url) =>
      fetch(url, {
        headers: { Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(20000),
        redirect: "error",
        cache: "no-store",
      });
  }
  const get = async (path: string) => {
    const r = await request!(drive + path);
    if (!r.ok)
      throw new Fault(
        "Google Drive could not read this folder or file. Check sharing and try again.",
        502,
      );
    return r;
  };
  if (!file) {
    const meta = await (
      await get(
        "/" +
          folder +
          "?supportsAllDrives=true&fields=name,mimeType,trashed,driveId",
      )
    ).json();
    check(
      meta.mimeType === "application/vnd.google-apps.folder" && !meta.trashed,
      "Choose a readable Google Drive folder.",
      400,
    );
    const qs = new URLSearchParams({
      q:
        "'" +
        folder +
        "' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'",
      fields: "nextPageToken,incompleteSearch,files(id,name,mimeType,size)",
      pageSize: "50",
      orderBy: "name",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (meta.driveId) {
      qs.set("corpora", "drive");
      qs.set("driveId", meta.driveId);
    }
    if (page) qs.set("pageToken", page);
    const list = await (await get("?" + qs)).json();
    check(
      !list.incompleteSearch,
      "Drive returned a partial list. Try again.",
      502,
    );
    return {
      name: meta.name,
      files: (list.files as Entry[]).map(info),
      next: list.nextPageToken,
    };
  }
  const f: Entry = await (
    await get(
      "/" +
        file +
        "?supportsAllDrives=true&fields=id,name,mimeType,size,parents,trashed",
    )
  ).json();
  check(
    f.id === file && !f.trashed && f.parents?.includes(folder),
    "File is outside the job folder.",
    403,
  );
  const detail = info(f);
  check(!detail.issue, detail.issue, 400);
  const response = await get(
    "/" +
      file +
      (f.mimeType === native
        ? "/export?mimeType=text%2Fplain"
        : "?alt=media&supportsAllDrives=true"),
  );
  const reader = response.body?.getReader();
  check(reader, "No file data.", 502);
  const chunks: Uint8Array[] = [];
  let n = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > limit) {
      await reader.cancel();
      throw new Fault("File exceeds 5 MB.", 413);
    }
    chunks.push(value);
  }
  return { name: detail.name, data: Buffer.concat(chunks).toString("base64") };
}
