import { test, expect, btn, row, setup, add } from "../support.js";

test("empty household, instant suggestions, decimals, free text and undo", async ({ page, server }, info) => {
  await setup(page, server);
  await expect(page.getByText("Your list is empty")).toBeVisible();
  await page.locator("#query").fill("Milch");
  await page.locator(".option").filter({ has: page.getByText("Milk", { exact: true }) }).click();
  await expect(page.locator("#query")).toBeFocused();
  await page.locator("#query").press("Escape");
  await btn(page, "Edit item · Milk · 1 l").click();
  await page.getByLabel("Quantity").fill("1,5");
  await btn(page, "Save").click();
  await expect(btn(page, "Edit item · Milk · 1.5 l")).toBeVisible();
  await add(page, "Apfel");
  await add(page, "Bread");
  await add(page, "<b>Batteries</b>");
  await expect(row(page, "<b>Batteries</b>")).toBeVisible();
  await expect(page.locator("body b")).toHaveCount(0);
  await expect(row(page, "Apple")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (process.env.GROCIO_SCREENSHOTS) await page.screenshot({ path: process.env.GROCIO_SCREENSHOTS + "/" + info.project.name + ".png" });
  await row(page, "Apple").click();
  await row(page, "Milk").click();
  await btn(page, "Undo").click();
  await expect(row(page, "Milk")).toBeVisible();
  await btn(page, "Undo").click();
  await expect(row(page, "Apple")).toBeVisible();
});

test("the search dock stays near the keyboard and fits short suggestion lists", async ({ page, server }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  await setup(page, server);
  await page.evaluate(() => {
    const sheet = [...document.styleSheets].find(sheet => sheet.href?.endsWith("/style.css"))!;
    sheet.insertRule(":root { --dock-safe-bottom: 34px; }", sheet.cssRules.length);
  });
  const query = page.locator("#query");
  await query.fill("Wasc");
  const free = btn(page, "Add “Wasc”");
  await expect(free).toBeVisible();

  // Model Safari keeping the layout viewport tall while the keyboard shrinks and pans the visual viewport.
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperties(viewport, {
      height: { configurable: true, value: 327 },
      offsetTop: { configurable: true, value: 90 },
    });
    viewport.dispatchEvent(new Event("resize"));
  });

  const picker = page.locator("#picker");
  const searchbar = page.locator("#searchbar");
  const pickerBox = (await picker.boundingBox())!;
  const searchBox = (await searchbar.boundingBox())!;
  const freeBox = (await free.boundingBox())!;
  expect.soft(417 - searchBox.y - searchBox.height, "gap above the keyboard").toBe(8);
  expect.soft(freeBox.y + freeBox.height, "free-text row fits inside the picker")
    .toBeLessThanOrEqual(pickerBox.y + pickerBox.height);

  await query.fill("");
  const longPickerBox = (await picker.boundingBox())!;
  expect(longPickerBox.y).toBeGreaterThanOrEqual(90);
  expect((await searchbar.boundingBox())!.y).toBe(searchBox.y);
  await expect.poll(() => picker.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);

  // Also model browsers that shrink the layout viewport with the keyboard (interactive-widget=resizes-content).
  await page.evaluate(() => {
    const viewport = window.visualViewport as unknown as Record<string, unknown>;
    delete viewport.height;
    delete viewport.offsetTop;
  });
  await page.setViewportSize({ width: 430, height: 517 });
  await expect.poll(async () => {
    const box = (await searchbar.boundingBox())!;
    return Math.round(517 - box.y - box.height);
  }, { message: "gap above keyboard after layout resize" }).toBe(8);

  await query.press("Escape");
  await page.setViewportSize({ width: 430, height: 932 });
  await expect.poll(async () => {
    const box = (await searchbar.boundingBox())!;
    return Math.round(932 - box.y - box.height);
  }).toBe(52);
});

test("both toast variants fade out smoothly", async ({ page, server }) => {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(start);
  await setup(page, server);
  const toast = page.locator("#toast");

  // Simple toast fades out at the end of its 3-second lifetime.
  await add(page, "Apple");
  await expect(toast).toContainText("Added");
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await page.clock.runFor(2699);
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await page.clock.runFor(1);
  await expect(toast).toHaveClass(/\bfading\b/);
  await page.clock.runFor(299);
  await expect(toast).toHaveClass(/\bfading\b/);
  await page.clock.runFor(1);
  await expect(toast).toBeHidden();
  await expect(toast).toBeEmpty();

  // Undo toast fades out at the end of its 6-second lifetime.
  await row(page, "Apple").click();
  await expect(btn(page, "Undo")).toBeVisible();
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await page.clock.runFor(5699);
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await page.clock.runFor(1);
  await expect(toast).toHaveClass(/\bfading\b/);
  await page.clock.runFor(299);
  await expect(toast).toHaveClass(/\bfading\b/);
  await page.clock.runFor(1);
  await expect(btn(page, "Undo")).toHaveCount(0);
  await expect(toast).toBeHidden();

  // Clicking Undo fades out, and a new toast interrupts the fade cleanly.
  await add(page, "Bread");
  await row(page, "Bread").click();
  await btn(page, "Undo").click();
  await expect(toast).toHaveClass(/\bfading\b/);
  await page.clock.runFor(150);
  await expect(toast).toHaveClass(/\bfading\b/);
  await add(page, "Milk");
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await expect(toast).toContainText("Added");
  await page.clock.runFor(200);
  await expect(toast).not.toHaveClass(/\bfading\b/);
  await expect(toast).toContainText("Added");
});
