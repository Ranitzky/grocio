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
