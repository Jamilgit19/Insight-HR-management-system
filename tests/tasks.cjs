const { chromium } = require("playwright-core"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  p.setDefaultTimeout(35000);
  const shot = async (n) => {
    await p.waitForTimeout(650);
    await p.screenshot({
      path: path.join(
        process.env.SHOTS || require("node:os").tmpdir(),
        n + ".png",
      ),
    });
  };
  try {
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const card = (title) => p.locator(".tkCard").filter({ hasText: title });
    const closed = () => p.locator("dialog").waitFor({ state: "detached" });
    const fits = async () =>
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await p.goto("http://127.0.0.1:3210/demo/tasks", { timeout: 60000 });
    await p.locator(".tkCard").first().waitFor();
    await shot("tasks");
    await fits();
    assert.equal(await p.locator(".tkLane").count(), 5);
    await card("Shortlist product designers").dragTo(
      p.locator('[data-phase="In progress"]'),
    );
    await click("Undo");
    await p
      .locator('[data-phase="To do"]')
      .getByText("Shortlist product designers")
      .waitFor();
    await click("Overdue");
    assert.equal(await p.locator(".tkCard").count(), 2);
    await click("All tasks");
    await click("Filters");
    await p.getByLabel("Filter category").selectOption("Hiring");
    assert.equal(await p.locator(".tkCard").count(), 3);
    await click("Clear filters");
    await click("Filters");
    await click("New task");
    const title = "Check employment references";
    await p.getByLabel("Task title").fill(title);
    await p.locator("dialog select[name=area]").selectOption("Hiring");
    await p.getByLabel(/Checklist/).fill("Call reference\nRecord response");
    await click("Create task");
    await closed();
    await card(title).click();
    await p.locator(".tkStep").first().click();
    await p.locator(".tkStep input:checked").waitFor();
    await p
      .getByLabel("Comment", { exact: true })
      .fill("First reference confirmed.");
    await click("Post");
    await p.locator(".tkNote").waitFor();
    await shot("task-details");
    await p.getByLabel("Task status").selectOption("Waiting");
    await closed();
    await p.reload();
    await p.locator('[data-phase="Waiting"]').getByText(title).waitFor();
    await click("Calendar");
    await p.locator(".hcGrid").waitFor();
    await p.getByLabel("Search events").fill(title);
    if (!(await p.locator(".hcAll").filter({ hasText: title }).count())) {
      await p.getByLabel("Calendar view").selectOption("7");
      if (!(await p.locator(".hcAll").filter({ hasText: title }).count()))
        await click("Previous period");
    }
    await p.locator(".hcAll").filter({ hasText: title }).click();
    await p.locator(".hcRow").filter({ hasText: title }).click();
    await click("Open tasks");
    await p.locator("dialog.tkPanel h2").getByText(title).waitFor();
    await click("Edit task");
    await p.getByLabel("Task title").fill(title + " today");
    await click("Save changes");
    await closed();
    await card(title).click();
    await click("Archive");
    await click("Confirm archive");
    await closed();
    await click("Archived");
    await card(title).click();
    await click("Restore task");
    await closed();
    await click("All tasks");
    await click("List view");
    await p.locator(".tkList").waitFor();
    await p.setViewportSize({ width: 375, height: 850 });
    await p.reload();
    await p.locator(".tkList .tkCard").first().waitFor();
    await fits();
    await shot("tasks-mobile");
    await click("Board view");
    await fits();
    await shot("tasks-mobile-board");
    assert.deepEqual(issues, []);
    console.log(
      "PASS board drag, undo, filters, task creation, checklist, comments, persistence, calendar, editing, archive, restore and mobile",
    );
  } catch (e) {
    await shot("task-error");
    console.log(issues);
    throw e;
  } finally {
    await b.close();
  }
})();
