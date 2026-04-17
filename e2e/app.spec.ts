import { expect, test } from "@playwright/test";
import { createSeedItems, STORAGE_KEY } from "../src/lib/grocio";
import { gotoSeededApp } from "./support";

test.beforeEach(async ({ page }) => {
  await gotoSeededApp(page);
});

test("loads the same seeded shopping list on every fresh run", async ({ page }) => {
  await expect(page.getByPlaceholder("Was brauchst du?")).toBeVisible();
  await expect(page.getByRole("button", { name: /Kategorie Gemuese zuklappen/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Banane 6 Stk/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Milch 2 l/i })).toBeVisible();

  const storedItems = await page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  }, STORAGE_KEY);

  expect(storedItems).toEqual(createSeedItems());
});

test("adds a catalog item on top of the seeded data", async ({ page }) => {
  await page.getByPlaceholder("Was brauchst du?").fill("Tom");
  await page.getByRole("button", { name: /Vorschlag Tomate/i }).click();
  await page.getByRole("button", { name: "Zur Liste hinzufuegen" }).click();

  await expect(page.getByRole("button", { name: /Tomate 1 Stk/i })).toBeVisible();
  await expect(page.getByText("3 offen")).toBeVisible();
});

test("starts a new test from the original seed instead of leaked browser state", async ({ page }) => {
  await expect(page.getByRole("button", { name: /Banane 6 Stk/i })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: /Tomate 1 Stk/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Kategorie Gemuese zuklappen/i })).toBeVisible();
});
