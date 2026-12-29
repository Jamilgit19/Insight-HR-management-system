const { chromium } = require("playwright-core"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 1150 } });
    const issues = [];
    p.on("pageerror", (e) => issues.push(e.message));
    p.setDefaultTimeout(30000);
    const shot = async (n) => {
      await p.waitForTimeout(850);
      await p.screenshot({
        path: path.join(
          process.env.SHOTS || require("node:os").tmpdir(),
          n + ".png",
        ),
      });
    };
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.goto("http://127.0.0.1:3210/demo/calendar");
    await p.locator(".hcBlock").first().waitFor();
    const white = async (selector) =>
      assert.equal(
        await p
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(255, 255, 255)",
      );
    await white(".hc");
    await white(".hcDay");
    await shot("calendar");
    assert.equal(
      await p
        .locator(".hcBlock")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
      "hcArrive",
    );
    const view = p.getByLabel("Calendar view");
    await view.selectOption("7");
    assert.equal(await p.locator(".hcCol").count(), 7);
    await view.selectOption("1");
    assert.equal(await p.locator(".hcCol").count(), 1);
    await view.selectOption("5");
    assert.equal(await p.locator(".hcCol").count(), 5);
    const first = p.locator(".hcSoon button").first();
    await first.click();
    await p.locator("dialog").waitFor();
    await p.keyboard.press("Escape");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await click("Today");
    await click("Next period");
    await click("Previous period");
    await click("Today");
    await p.getByLabel("Filter by event type").selectOption("Training");
    assert.equal(await p.locator(".hcBlock.blue").count(), 0);
    await p.getByLabel("Filter by event type").selectOption("");
    await click("New event");
    await white("dialog");
    await white("dialog input");
    await shot("calendar-editor");
    const title = "Calendar QA " + Date.now();
    await p.getByLabel("Event title").fill(title);
    await click("Save event");
    await p.locator("dialog").waitFor({ state: "hidden" });
    await p.reload();
    await p.getByLabel("Search events").fill(title);
    const slot = p.locator(".hcBlock").filter({ hasText: title });
    await slot.click();
    await click("Edit event");
    await p.getByLabel("Event title").fill(title + " edited");
    await click("Save event");
    await p
      .locator(".hcBlock")
      .filter({ hasText: title + " edited" })
      .click();
    await click("Delete");
    await click("Confirm delete");
    await slot.waitFor({ state: "detached" });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.setViewportSize({ width: 375, height: 876 });
    await p.reload();
    await p.locator(".hcNew").first().waitFor();
    await white(".hc");
    await shot("calendar-mobile");
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.equal(await p.locator(".hcCol").count(), 1);
    assert.equal(
      await p
        .locator(".hcSoon button")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    assert.deepEqual(issues, []);
    console.log(
      "PASS calendar navigation, filters, persistence, editing, deletion, mobile and reduced motion",
    );
  } finally {
    await b.close();
  }
})();
