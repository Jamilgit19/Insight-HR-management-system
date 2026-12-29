import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ats,
  rank,
  emailIn,
  phoneIn,
  nameIn,
  folderId,
} from "../lib/screening";
import { hiring } from "../lib/recruiting";
import { driveRead } from "../lib/drive";
test("ATS flags and parsed contact details", () => {
  const s =
    "Rose Price\nrose@example.org\n+12025550199\nExperience\nDelivered project onboarding for teams across three cities with the product team.\nSkills\nNode.js, CSS";
  assert.equal(nameIn(s, "file.txt"), "Rose Price");
  assert.equal(phoneIn(s), "+12025550199");
  assert.equal(emailIn(s), "rose@example.org");
  assert.equal(ats(s).ok, true);
  assert.equal(ats("scanned").ok, false);
  assert.equal(ats(s.replace("Skills", "Qualities")).ok, false);
});
test("call ranking is per job, repetition does not help, ties stand, ATS issues do not change rank", () => {
  const h = hiring(true, "2026-01-01"),
    job = h.jobs[0];
  const all = job.required.join(" ");
  const p = h.candidates[0];
  const rows = rank(job, [
    { ...p, cv: all + " Figma" },
    { ...p, id: "other", cv: all + " Figma Figma" },
    { ...p, id: "highest", cv: all + " Framer" },
    { ...p, id: "few", cv: "Figma Framer Accessibility Design systems" },
    { ...p, stage: "Hired" },
    h.candidates[1],
  ]);
  assert.deepEqual(
    rows.map((a) => a.rank),
    [1, 2, 2, 4],
  );
  assert.equal(rows[0].c.id, "highest");
  assert.equal(rows[0].ats.ok, false);
});
test("read-only Google folder metadata, pagination and Google Docs export with parent check", async () => {
  const folder = "abc0123456789",
    file = "def0123456789";
  assert.equal(
    folderId(
      "https://drive.google.com/drive/folders/" + folder + "?usp=sharing",
    ),
    folder,
  );
  assert.equal(folderId("https://other.invalid/drive/folders/" + folder), "");
  let wrong = false;
  const request: typeof fetch = async (url) => {
    const u = new URL(String(url));
    assert.equal(u.hostname, "www.googleapis.com");
    if (u.pathname.endsWith(folder))
      return Response.json({
        name: "Hiring",
        mimeType: "application/vnd.google-apps.folder",
      });
    const f = {
      id: file,
      name: "Doc",
      mimeType: "application/vnd.google-apps.document",
      parents: [wrong ? "another" : folder],
    };
    if (u.pathname.endsWith("/files")) {
      assert.ok(u.searchParams.get("q")!.includes(folder));
      assert.equal(u.searchParams.get("pageToken"), "page2");
      return Response.json({ files: [f], nextPageToken: "page3" });
    }
    if (u.pathname.endsWith(file)) return Response.json(f);
    assert.ok(u.pathname.endsWith("/export"));
    return new Response("Readable CV");
  };
  const list = await driveRead(folder, undefined, "page2", request);
  assert.equal(list.next, "page3");
  assert.equal(list.files?.[0].name, "Doc.txt");
  const r = await driveRead(folder, file, undefined, request);
  assert.equal(Buffer.from(r.data!, "base64").toString(), "Readable CV");
  wrong = true;
  await assert.rejects(driveRead(folder, file, undefined, request), /outside/);
});
