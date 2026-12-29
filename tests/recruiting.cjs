const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const JSZip = require("jszip");
const path = require("node:path");
const dir = process.env.SHOTS || require("node:os").tmpdir();
async function test() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1090 },
  });
  const logs = [];
  page.on("pageerror", (e) => logs.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 250));
  });
  page.setDefaultTimeout(8000);
  const d = page.getByRole("dialog");
  const btn = (name, root = page) =>
    root.getByRole("button", { name, exact: true }).first().click();
  const field = (name) => d.locator('[name="' + name + '"]');
  const wait = () => d.waitFor({ state: "hidden" });
  const shot = (name) =>
    page.screenshot({ path: path.join(dir, name + ".png") });
  try {
    await page.setContent("<p>React TypeScript CSS design systems</p>");
    const pdf = await page.pdf();
    const zip = new JSZip();
    zip.file(
      "word/document.xml",
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Figma and prototyping</w:t></w:r></w:p></w:body></w:document>',
    );
    const docx = await zip.generateAsync({ type: "nodebuffer" });
    await page.goto("http://127.0.0.1:3210/demo/recruiting", {
      waitUntil: "networkidle",
    });
    await page.getByText("CV keyword matches").waitFor();
    await shot("recruiting");
    await btn("Figma");
    await page.locator("mark").waitFor();
    await btn("Settings", page.locator(".review"));
    await field("preferred").fill("Illustrator, Research");
    await btn("Save keywords", d);
    await wait();
    await btn("Shortlist", page.locator(".review"));
    await page.waitForFunction(
      () => document.querySelector(".review select").value === "Shortlisted",
    );
    console.log("PASS CV highlights, job settings, shortlist");
    await btn("Add candidate");
    await field("name").fill("Willa Ford");
    await field("email").fill("willa@example.org");
    for (const [name, buffer, word] of [
      ["cv.pdf", pdf, "React"],
      ["cv.docx", docx, "Figma"],
      ["cv.txt", Buffer.from("User research and Figma"), "User research"],
    ]) {
      await d
        .locator("input[type=file]")
        .setInputFiles({ name, buffer, mimeType: "application/octet-stream" });
      await page.waitForFunction(
        (word) =>
          document
            .querySelector("dialog textarea[name=cv]")
            .value.includes(word),
        word,
      );
      console.log("PASS", name);
    }
    await btn("Add candidate", d);
    await wait();
    await page.locator(".review h2").getByText("Willa Ford").waitFor();
    await btn("Schedule", page.locator(".review"));
    await field("place").fill("Room 302");
    await field("start").fill("2029-02-01T11:00");
    await field("panel").first().check();
    await btn("Schedule interview", d);
    await wait();
    await page
      .locator(".hireNav button")
      .filter({ hasText: "Interviews" })
      .click();
    const item = page.locator(".interview").filter({ hasText: "Willa Ford" });
    await btn("Update status", item);
    await field("status").selectOption("Confirmed");
    await btn("Save status", d);
    await wait();
    await item.getByText("Confirmed").waitFor();
    await btn("Write SMS", item);
    await field("template").selectOption("Reminder");
    await field("text").fill("Remember our panel in Room 302.");
    await btn("Save draft", d);
    await d.getByText("Review SMS").waitFor();
    await page.waitForTimeout(400);
    await shot("sms");
    await btn("Simulate send", d);
    await wait();
    await btn("SMS center");
    await page.getByText("Simulated", { exact: true }).waitFor();
    console.log(
      "PASS interview assignment, status, SMS simulation and history",
    );
    await btn("Interviewers");
    await btn("Add interviewer");
    await field("phone").fill("+12025550145");
    await field("consent").check();
    await btn("Save interviewer", d);
    await wait();
    await page.getByText("+12025550145", { exact: false }).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    for (const label of [
      "Interviewers",
      "SMS center",
      "Interviews",
      "Jobs & keywords",
      "Candidates",
    ]) {
      await page
        .locator(".hireNav button")
        .filter({ hasText: label })
        .first()
        .click();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        390,
        label,
      );
    }
    await page.locator(".poolRows button").first().click();
    await page.locator(".review h2").waitFor();
    await page.waitForTimeout(3650);
    await shot("recruit-mobile");
    await btn("All candidates");
    assert.deepEqual(logs, []);
    console.log("PASS roster, mobile widths and mobile review");
  } catch (e) {
    console.log(logs, (await page.locator("body").innerText()).slice(-650));
    await shot("hire-failure");
    throw e;
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
