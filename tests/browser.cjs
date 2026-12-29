const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const path = require("node:path");
const os = require("node:os");
const fs = require("node:fs");
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "insight-browser-"));
const port = String(36000 + Math.floor(Math.random() * 10000));
const base = "http://127.0.0.1:" + port;
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  {
    windowsHide: true,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "",
      POSTGRES_URL: "",
      VERCEL: "",
      APP_URL: base,
      INSIGHT_DATA: folder,
      RESEND_API_KEY: "",
      STRIPE_SECRET_KEY: "",
      INSIGHT_LOCAL_MODEL: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
);
process.on("exit", () => server.kill());
(async () => {
  for (let retry = 0; retry < 60; retry++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const p = await browser.newPage({ viewport: { width: 1366, height: 910 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  function observe(page) {
    page.on("pageerror", (e) => {
      console.log("PAGE ERROR", e.message.slice(0, 220));
      errors.push(e.message);
    });
    page.on("response", async (r) => {
      if (!r.ok() && r.status() !== 304)
        console.log(
          "HTTP",
          r.status(),
          r.url(),
          (await r.text()).slice(0, 200),
        );
    });
  }
  observe(p);
  const btn = (name, root = p) =>
    root.getByRole("button", { name, exact: true }).first().click();
  const fill = (name, value, root = p) =>
    root
      .locator('[name="' + name + '"]')
      .first()
      .fill(value);
  const dialog = p.getByRole("dialog");
  const see = (text, root = p) =>
    root.getByText(text, { exact: true }).first().waitFor();
  const closed = () => dialog.waitFor({ state: "hidden" });
  const shot = async (name) =>
    p.screenshot({ path: path.join(folder, name + ".png") });
  try {
    await p.goto(base + "/signup");
    await fill("name", "Taylor Wong");
    await fill("company", "Studio Check");
    await fill("email", "test" + Date.now() + "@example.org");
    await fill("password", "long-test-pass");
    await btn("Start free trial");
    await see("Overview");
    await btn("Add employee");
    for (const [k, v] of Object.entries({
      name: "Sam Fisher",
      email: "sam@example.org",
      job: "Designer",
      dept: "Design",
    }))
      await fill(k, v, dialog);
    await dialog
      .getByRole("checkbox", { name: "Create a private invitation" })
      .check();
    await btn("Add employee", dialog);
    await see("Private invitation");
    const link = await dialog.locator("input").inputValue();
    const employee = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    employee.setDefaultTimeout(6000);
    observe(employee);
    await employee.goto(link);
    await btn("Accept invitation", employee);
    await see("Overview", employee);
    console.log("PASS signup, add employee and single-use invite");
    await btn("Leave", employee);
    await btn("Request leave", employee);
    await fill("start", "2027-03-01", employee);
    await fill("end", "2027-03-03", employee);
    await btn("Submit request", employee);
    await see("Pending", employee);
    await btn("Close", dialog);
    await p.reload();
    await see("Overview");
    await btn("Leave");
    await btn("Approve");
    await see("Approved");
    console.log("PASS leave request from mobile and admin approval");
    await btn("Onboarding");
    await btn("Start checklist");
    await btn("Start checklist", dialog);
    await closed();
    await p.locator(".flow input").first().click();
    await see("1 / 4");
    console.log("PASS onboarding");
    await btn("Documents");
    await btn("Add document");
    await fill("name", "Testing contract", dialog);
    await dialog.locator("select").selectOption({ label: "Sam Fisher" });
    await btn("Use acknowledgment template", dialog);
    await dialog.locator("input[type=checkbox]").check();
    await btn("Save document", dialog);
    await closed();
    await employee.goto(base + "/app/documents");
    await employee.getByText("Testing contract").click();
    await fill("name", "Sam Fisher", employee);
    await employee.locator("dialog input[type=checkbox]").check();
    await btn("Sign document", employee);
    await see("Signed", employee);
    console.log("PASS document creation and employee signature");
    await btn("Employees");
    await btn("Import");
    await dialog
      .locator("input[type=file]")
      .setInputFiles("public/employees.csv");
    await btn("Import employees", dialog);
    await closed();
    await see("Sam Lee");
    console.log("PASS CSV import");
    await btn("Reports");
    await btn("Export report");
    const download = p.waitForEvent("download");
    await btn("Download CSV", dialog);
    console.log("PASS export", (await download).suggestedFilename());
    await p.goto(base + "/demo");
    await p.getByRole("heading", { name: "Overview", exact: true }).waitFor();
    await btn("Attendance");
    await btn("Clock in");
    await see("Clock out");
    await btn("Clock out");
    await see("Clock in");
    console.log("PASS attendance");
    await btn("Performance");
    await btn("Set goal");
    await fill("name", "Recruit 3 engineers", dialog);
    await btn("Create goal", dialog);
    await closed();
    await see("Recruit 3 engineers");
    await btn("HR assistant");
    await fill("question", "What are our core working hours?", dialog);
    await btn("Find answer", dialog);
    await dialog.getByText(/Source · Employee handbook/).waitFor();
    await btn("Close", dialog);
    console.log("PASS goal and policy retrieval");
    await btn("Billing");
    await btn("Choose Growth");
    await btn("Confirm demo plan");
    await closed();
    await p.getByText(/Sample ·/).waitFor();
    console.log("PASS sandbox invoice");
    await p.keyboard.press("Control+k");
    await dialog.locator("input").fill("sophia");
    await dialog.getByText("Sophia Chen").click();
    await see("Employee profile");
    await btn("Close", dialog);
    console.log("PASS keyboard search");
    for (const width of [390, 1366]) {
      await p.setViewportSize({ width, height: 900 });
      for (const page of [
        "employees",
        "onboarding",
        "leave",
        "attendance",
        "documents",
        "performance",
        "reports",
        "settings",
        "billing",
        "integrations",
      ]) {
        await p.goto(base + "/demo/" + page);
        await p.locator(".mainBody h1").waitFor();
        const check = await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.body.innerText.includes("Application error"),
        ]);
        if (check[0] > width || check[1]) {
          errors.push([width, page, check]);
          console.log("LAYOUT", width, page, check);
        }
        if (["employees", "leave", "billing", "onboarding"].includes(page))
          await shot(page + width);
      }
    }
    console.log("Layout checks finished", errors);
    assert.equal(errors.length, 0);
  } catch (e) {
    console.error(e.message);
    console.log((await p.locator("body").innerText()).slice(-700));
    await shot("failure");
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.kill();
    console.log("Test directory", folder);
  }
})();
