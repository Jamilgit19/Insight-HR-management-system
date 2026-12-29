const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const dir = process.env.SHOTS || require("node:os").tmpdir();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1094 },
    });
    const issues = [];
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 200));
    });
    const base = "http://127.0.0.1:3210";
    const screenshot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(850);
      await page.screenshot({ path: path.join(dir, name + ".png") });
    };
    await page.goto(base + "/", { waitUntil: "networkidle" });
    const bottom = await page
      .locator(".hero")
      .evaluate((el) => el.getBoundingClientRect().bottom);
    await page.setViewportSize({ width: 1440, height: Math.ceil(bottom + 22) });
    await screenshot("home");
    const gradients = await page
      .locator(".logo linearGradient")
      .evaluateAll((els) => els.map((e) => e.id));
    assert.equal(new Set(gradients).size, gradients.length);
    await page.setViewportSize({ width: 1440, height: 1094 });
    await page.goto(base + "/demo/dashboard");
    await page.locator(".currentSeries").waitFor();
    const animation = () =>
      page
        .locator(".currentSeries")
        .evaluate((el) => getComputedStyle(el).animationName);
    assert.equal(await animation(), "traceSeries");
    await screenshot("demo");
    assert.equal(
      await page
        .locator(".currentSeries")
        .evaluate((el) => getComputedStyle(el).strokeDasharray),
      "none",
    );
    const box = await page.locator(".metric").first().boundingBox();
    await page.locator(".metric").first().hover();
    await page.waitForTimeout(300);
    const hover = await page.locator(".metric").first().boundingBox();
    assert.equal(hover.height, box.height);
    await page.mouse.move(3, 2);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await animation(), "none");
    await page
      .getByRole("button", { name: "Add employee", exact: true })
      .click();
    assert.equal(
      await page
        .locator("dialog")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 845 });
    await screenshot("mobile");
    for (const [width, height, root] of [
      [390, 845, "/"],
      [360, 740, "/demo/dashboard"],
      [768, 960, "/"],
      [1280, 800, "/demo/dashboard"],
      [1366, 850, "/login"],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(base + root, { waitUntil: "networkidle" });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      if (width === 390) await screenshot("phone");
      if (width === 1280) await screenshot("laptop-workspace");
    }
    assert.deepEqual(issues, []);
    console.log(
      "PASS brand rendering, dashboard motion, hover dimensions, reduced motion, responsive widths and dialogs",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
