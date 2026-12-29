const { chromium } = require("playwright-core");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.env.SHOTS || os.tmpdir();
async function screen() {
  const b = await chromium.launch({ headless: true, channel: "chrome" });
  const p = await b.newPage({ viewport: { width: 1430, height: 980 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(7000);
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const shot = async (name) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(dir, name + ".png") });
  };
  const tmp = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), "insight-cvs-")),
    "Product Designer CVs",
  );
  fs.mkdirSync(tmp);
  for (const [i, name] of [
    "Mina Ross",
    "Evan Young",
    "Sara Dean",
    "Jamie Finch",
    "Sage Smith",
  ].entries()) {
    const text =
      name +
      "\n" +
      name.split(" ")[0] +
      "@example.org\n+1202555010" +
      i +
      "\nExperience\nDesigned a customer onboarding experience and supported user research for multiple small businesses.\nSkills\nFigma, " +
      [
        "Prototyping, Design systems, Framer, Accessibility",
        "Prototyping",
        "Framer",
        "Design systems",
        "Prototyping, Accessibility",
      ][i];
    fs.writeFileSync(path.join(tmp, name + ".txt"), text);
  }
  fs.writeFileSync(path.join(tmp, "Unreadable.txt"), "scan");
  fs.writeFileSync(path.join(tmp, "Other.xlsx"), "not a CV");
  try {
    await p.goto("http://127.0.0.1:3210/demo/recruiting?view=calls", {
      waitUntil: "networkidle",
    });
    await p.locator(".firstCall").waitFor();
    await click("Import folder");
    const folder = p.locator("input[webkitdirectory]");
    await folder.setInputFiles(tmp);
    await p.getByText("Unsupported file type").waitFor();
    await p.getByText("Check contact fields").waitFor();
    await shot("folder");
    await click("Import 5 & view call list");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await p.locator(".nextPerson h2").innerText(), "Mina Ross");
    await shot("calls");
    await p.getByLabel("Keyword filter").selectOption("All required");
    assert.equal(await p.locator(".rankNo").count(), 5);
    await p.getByLabel("Keyword filter").selectOption("All applicants");
    await click("Call details");
    await p.locator("dialog textarea").fill("Introduction completed");
    await click("Save call");
    await p.locator("dialog").waitFor({ state: "hidden" });
    assert.notEqual(await p.locator(".nextPerson h2").innerText(), "Mina Ross");
    await p.reload({ waitUntil: "networkidle" });
    await p.getByLabel("Call filter").selectOption("Reached");
    assert.equal(await p.locator(".nextPerson h2").innerText(), "Mina Ross");
    const download = p.waitForEvent("download");
    await click("Export CSV");
    assert.equal((await download).suggestedFilename(), "call-list.csv");
    await click("Import folder");
    await folder.setInputFiles(tmp);
    await p.getByText("Previously imported file").first().waitFor();
    await p.locator("dialog header button").click();
    await p.getByLabel("Call filter").selectOption("All calls");
    await p.setViewportSize({ width: 390, height: 860 });
    await shot("calls-phone");
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    await click("Review CV");
    await p.locator(".atsReport summary").click();
    await p.getByText("Email detected").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "PASS synced directory, ATS review, bulk import, keyword filters, duplicate detection, ranking, call outcome persistence, export and mobile",
    );
  } catch (e) {
    console.log(errors, (await p.locator("body").innerText()).slice(-900));
    await shot("screen-error");
    throw e;
  } finally {
    await b.close();
  }
}
screen().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
