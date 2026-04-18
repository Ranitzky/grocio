import { expect, test, type Page } from "@playwright/test";
import { CATALOG_STORAGE_KEY, createSeedItems, STORAGE_KEY, THEME_STORAGE_KEY } from "../src/lib/grocio";
import { gotoSeededApp } from "./support";

test.beforeEach(async ({ page }) => {
  await gotoSeededApp(page);
});

async function readStorageJson<T>(page: Page, key: string): Promise<T | null> {
  return page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  }, key);
}

async function readStorageValue(page: Page, key: string): Promise<string | null> {
  return page.evaluate((storageKey) => window.localStorage.getItem(storageKey), key);
}

test("loads the same seeded shopping list on every fresh run", async ({ page }) => {
  await expect(page.getByPlaceholder("Was brauchst du?")).toBeVisible();
  await expect(page.getByRole("button", { name: /Kategorie Gemüse zuklappen/i })).toBeVisible();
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
  await page.getByRole("button", { name: "Zur Liste hinzufügen" }).click();

  await expect(page.getByRole("button", { name: /Tomate 1 Stk/i })).toBeVisible();
  await expect(page.getByText("3 offen")).toBeVisible();
});

test("starts a new test from the original seed instead of leaked browser state", async ({ page }) => {
  await expect(page.getByRole("button", { name: /Banane 6 Stk/i })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: /Tomate 1 Stk/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Kategorie Gemüse zuklappen/i })).toBeVisible();
});

test("persists the selected theme across a reload", async ({ page }) => {
  const html = page.locator("html");
  const initialTheme = await html.getAttribute("data-theme");
  expect(initialTheme === "light" || initialTheme === "dark").toBeTruthy();

  await page.getByRole("button", { name: "Einstellungen öffnen" }).click();

  const settingsDialog = page.getByRole("dialog", { name: "Einstellungen" });
  await settingsDialog.getByRole("button", { name: "Theme wechseln" }).click();

  const nextTheme = initialTheme === "dark" ? "light" : "dark";
  await expect(html).toHaveAttribute("data-theme", nextTheme);

  await page.reload();

  await expect(html).toHaveAttribute("data-theme", nextTheme);
  expect(await readStorageValue(page, THEME_STORAGE_KEY)).toBe(nextTheme);

  await page.getByRole("button", { name: "Einstellungen öffnen" }).click();
  await expect(
    page.getByRole("dialog", { name: "Einstellungen" }).getByRole("button", { name: "Theme wechseln" })
  ).toHaveAttribute("aria-pressed", nextTheme === "dark" ? "true" : "false");
});

test("creates a custom category and reuses it when adding a free-text product", async ({ page }) => {
  await page.getByRole("button", { name: "Einstellungen öffnen" }).click();

  const settingsDialog = page.getByRole("dialog", { name: "Einstellungen" });
  await settingsDialog.getByPlaceholder("Zum Beispiel Tiefkühlkost").fill("Tiefkühl");
  await settingsDialog.getByRole("button", { name: "Kategorie anlegen" }).click();

  await expect(settingsDialog.getByRole("button", { name: "Kategorie Tiefkühl bearbeiten" })).toBeVisible();
  await settingsDialog.getByRole("button", { name: "Dialog schließen" }).click();

  await page.getByPlaceholder("Was brauchst du?").fill("Gnocchi");
  await page.getByRole("button", { name: /Eigenes Produkt Gnocchi anlegen/i }).click();

  const createDialog = page.getByRole("dialog", { name: "Produkt anlegen" });
  await createDialog.getByLabel("Kategorie").selectOption({ label: "Tiefkühl" });
  await createDialog.getByRole("button", { name: "Packung" }).click();
  await createDialog.getByRole("button", { name: "Produkt anlegen und hinzufügen" }).click();

  await expect(page.getByRole("button", { name: /Gnocchi 1 Packung/i })).toBeVisible();

  const storedCatalog = await readStorageJson<{
    categories: Array<{ id: string; label: string }>;
    products: Array<{ name: string; categoryId: string }>;
  }>(page, CATALOG_STORAGE_KEY);

  expect(storedCatalog?.categories.some((category) => category.label === "Tiefkühl")).toBe(true);

  const frozenCategory = storedCatalog?.categories.find((category) => category.label === "Tiefkühl");
  expect(
    storedCatalog?.products.some((product) => product.name === "Gnocchi" && product.categoryId === frozenCategory?.id)
  ).toBe(true);

  await page.reload();
  await expect(page.getByRole("button", { name: /Gnocchi 1 Packung/i })).toBeVisible();
});

test("creates a custom product in settings and syncs icon changes to existing list items", async ({ page }) => {
  await page.getByRole("button", { name: "Einstellungen öffnen" }).click();

  const settingsDialog = page.getByRole("dialog", { name: "Einstellungen" });
  await settingsDialog.getByPlaceholder("Zum Beispiel Margherita").fill("Limo");
  await settingsDialog.getByLabel("Standard-Einheit").selectOption("l");
  await settingsDialog.getByRole("button", { name: "Produkt anlegen" }).click();

  await expect(settingsDialog.getByText("Limo", { exact: true })).toBeVisible();
  await settingsDialog.getByRole("button", { name: "Dialog schließen" }).click();

  await page.getByPlaceholder("Was brauchst du?").fill("Limo");
  await page.getByRole("button", { name: /Vorschlag Limo/i }).click();
  await page.getByRole("button", { name: "Zur Liste hinzufügen" }).click();
  await expect(page.getByRole("button", { name: /Limo 1 l/i })).toBeVisible();

  await page.getByRole("button", { name: "Einstellungen öffnen" }).click();

  const productSettings = page.getByRole("dialog", { name: "Einstellungen" });
  await productSettings.getByRole("button", { name: "Produkt Limo bearbeiten" }).click();

  const iconEditor = productSettings.getByRole("group", { name: "Produkt Limo Icon" });
  await iconEditor.getByLabel("Produkt Limo Icon Suche").fill("Bier");
  await iconEditor.getByRole("button", { name: "Produkt Limo Icon: Bier" }).click();

  const storedCatalog = await readStorageJson<{
    products: Array<{ name: string; icon: string }>;
  }>(page, CATALOG_STORAGE_KEY);
  const storedItems = await readStorageJson<Array<{ name: string; icon: string }>>(page, STORAGE_KEY);

  expect(storedCatalog?.products.find((product) => product.name === "Limo")?.icon).toBe("beer");
  expect(storedItems?.find((item) => item.name === "Limo")?.icon).toBe("beer");
});
