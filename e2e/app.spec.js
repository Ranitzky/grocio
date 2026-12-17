import { readFile } from "node:fs/promises";
import { test, expect, btn, row, setup, add, otherPhone, password } from "./support.js";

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

test("language and appearance persist, catalog follows the store order", async ({ page, server }) => {
  await setup(page, server);
  await add(page, "Milk");
  await btn(page, "Settings").click();
  await page.getByLabel("Language").selectOption("de");
  await page.getByLabel("Farbschema").selectOption("dark");
  await btn(page, /^Kategorien \d+$/).click();
  await btn(page, "Nach oben · Obst").click();
  await expect(page.locator(".category-setting").first()).toContainText("Obst");
  await btn(page, "Neue Kategorie").click();
  await page.getByLabel("Name", { exact: true }).fill("Wochenmarkt");
  await btn(page, "Speichern").click();
  await expect(page.locator(".category-setting").last()).toContainText("Wochenmarkt");
  await page.keyboard.press("Escape");
  await btn(page, /^Produkte \d+$/).click();
  await btn(page, "Neues Produkt").click();
  await page.getByLabel("Name", { exact: true }).fill("Hofgemüse");
  await page.getByRole("combobox", { name: "Kategorie", exact: true }).selectOption({ label: "Wochenmarkt" });
  await btn(page, "Speichern").click();
  await expect(page.locator(".menu", { hasText: "Hofgemüse" })).toBeVisible();
  await btn(page, "Schließen").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await expect(row(page, "Milch")).toBeVisible();
  await page.getByPlaceholder("Was brauchst du?").fill("Hofgemüse");
  await page.locator(".option", { hasText: "Hofgemüse" }).click();
  await expect(row(page, "Hofgemüse")).toBeVisible();
});

test("offline language changes translate built-ins and preserve renamed catalog entries", async ({ page, server }) => {
  await setup(page, server);
  await add(page, "Kase");
  await add(page, "Bread");
  await add(page, "Zahnpasta");
  await expect(row(page, "Cheese")).toBeVisible();
  await expect(btn(page, "Edit item · Toothpaste · 1 pc")).toBeVisible();
  await btn(page, "Settings").click();
  await btn(page, /^Products \d+$/).click();
  await page.getByLabel("Find a product").fill("käse");
  await btn(page, "Cheese pack").click();
  await page.getByLabel("Name", { exact: true }).fill("Gouda");
  await btn(page, "Save").click();
  await expect(btn(page, "Gouda pack")).toBeVisible();
  await btn(page, "Close").click();

  await page.context().setOffline(true);
  await page.reload();
  await btn(page, "Settings").click();
  await page.getByLabel("Language").selectOption("de");
  await btn(page, "Schließen").click();
  await expect(row(page, "Brot")).toBeVisible();
  await expect(row(page, "Gouda")).toBeVisible();
  await expect(row(page, "Zahnpasta")).toBeVisible();
  await page.reload();
  await expect(page.locator(".group-name", { hasText: "Milchprodukte" })).toBeVisible();
  const query = page.getByPlaceholder("Was brauchst du?");
  await query.fill("Cheese");
  await expect(page.locator(".option.free")).toHaveCount(1);
  await expect(page.locator(".option", { hasText: "Gouda" })).toHaveCount(0);
  await query.fill("Bread");
  await expect(page.locator(".option.free")).toHaveCount(0);
  await query.press("Enter");
  await expect(btn(page, "Artikel bearbeiten · Brot · 2 Stk.")).toBeVisible();
  await query.fill("Toothpaste");
  await page.locator(".option", { hasText: "Zahnpasta" }).click();
  await expect(page.locator(".group-name", { hasText: "Körperpflege" })).toBeVisible();
  await expect(btn(page, "Artikel bearbeiten · Zahnpasta · 2 Stk.")).toBeVisible();
});

test("live shopping, offline restart, row-specific conflict and recovery", async ({ page, browser, server }) => {
  await setup(page, server);
  const peer = await otherPhone(browser, server);
  try {
    await add(page, "Milk");
    await expect(row(peer, "Milk")).toBeVisible();
    await page.context().setOffline(true);
    await page.reload();
    await expect(row(page, "Milk")).toBeVisible();
    await row(page, "Milk").click();
    await page.locator("#query").fill("Soap bars");
    await page.locator("#query").press("Enter");
    await page.locator("#query").press("Escape");
    await expect(row(page, "Soap bars")).toBeVisible();
    await page.reload();
    await expect(row(page, "Soap bars")).toBeVisible();
    await add(peer, "Milk");
    await expect(btn(peer,"Edit item · Milk · 2 l")).toBeVisible();
    await page.context().setOffline(false);
    await expect(row(peer, "Soap bars")).toBeVisible({ timeout: 10000 });
    await page.locator("#review").click();
    await btn(page,"1 l").click();
    await btn(page,"Apply").click();
    await expect(btn(peer,"Edit item · Milk · 1 l")).toBeVisible();
  } finally { await peer.close(); }
});

test("JSON export, merge with file precedence and replace", async ({ page, server }) => {
  await setup(page, server);
  await add(page, "Milk");
  await btn(page, "Settings").click();
  const event = page.waitForEvent("download");
  await btn(page, "Export JSON").click();
  const data = JSON.parse(await readFile(await (await event).path(), "utf8"));
  expect(Object.keys(data).sort()).toEqual(["categories", "format", "items", "products"]);
  data.items[0].amount = 4;
  await btn(page, "Close").click();
  await add(page, "Bread");
  async function load(mode) {
    await btn(page, "Settings").click();
    await btn(page, "Import JSON").click();
    await page.locator("input[type=file]").setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
    await page.getByLabel("Import mode").selectOption(mode);
    await btn(page, "Preview").click();
    await expect(btn(page, "Download current backup")).toBeVisible();
  }
  await load("merge");
  await btn(page, "Confirm import").click();
  await expect(btn(page, "Edit item · Milk · 4 l")).toBeVisible();
  await expect(row(page, "Bread")).toBeVisible();
  await load("replace");
  await btn(page, "Confirm import").click();
  await expect(row(page, "Bread")).toHaveCount(0);
  await expect(row(page, "Milk")).toBeVisible();
});

test("old offline edits require individual review after a restore", async ({ page, browser, server }) => {
  await setup(page, server);
  const peer = await otherPhone(browser, server);
  try {
    await page.context().setOffline(true);
    for (const name of ["Bread","Milk"]) {
      await page.locator("#query").fill(name);
      await page.locator("#query").press("Enter");
      await page.locator("#query").press("Escape");
      await expect(row(page, name)).toBeVisible();
    }
    await peer.evaluate(async () => {
      const { api } = await import("/sync.js");
      const data = await api("export");
      const { rev } = await api("state");
      const payload = { data, rev, mode: "replace" };
      const { confirm } = await api("preview", payload);
      await api("import", { ...payload, confirm });
    });
    await page.context().setOffline(false);
    await expect(page.locator("#review")).toHaveText("Review changes · 2");
    await expect(row(peer, "Bread")).toHaveCount(0);
    await page.locator("#review").click();
    await expect(page.getByRole("dialog")).toContainText("Bread");
    await btn(page, "Keep shared list").click();
    await expect(page.getByRole("dialog")).toContainText("Milk");
    await btn(page, "Apply").click();
    await expect(row(peer, "Milk")).toBeVisible();
    await expect(row(peer, "Bread")).toHaveCount(0);
    await expect(page.locator("#review")).toBeHidden();
  } finally { await peer.close(); }
});

test("expired session preserves offline edits until login and deliberate logout clears the cache", async ({ page, server }) => {
  await setup(page, server);
  await page.context().setOffline(true);
  await page.locator("#query").fill("Coffee");
  await page.locator("#query").press("Enter");
  await expect(row(page, "Coffee")).toBeVisible();
  await page.context().clearCookies();
  await page.reload();
  await expect(row(page, "Coffee")).toBeVisible();
  await page.context().setOffline(false);
  await expect(btn(page, "Sign in")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await btn(page, "Sign in").click();
  await expect(btn(page, "Offline ready")).toBeVisible();
  await expect(row(page, "Coffee")).toBeVisible();
  await btn(page, "Settings").click();
  await btn(page, "Sign out").click();
  await expect(btn(page, "Sign in")).toBeVisible();
  await page.context().setOffline(true);
  await page.reload();
  await expect(btn(page, "Retry")).toBeVisible();
  await expect(row(page, "Coffee")).toHaveCount(0);
});

test("matching names require a choice and a changed preview cannot overwrite newer items", async ({ page, browser, server }) => {
  await setup(page, server);
  const peer = await otherPhone(browser, server);
  try {
    const data = await (await page.request.get(server + "/api/export")).json();
    data.products.find(p => p.id === "milch").id = "foreign-milk";
    await btn(page, "Settings").click();
    await btn(page, "Import JSON").click();
    await page.locator("input[type=file]").setInputFiles({ name: "test.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
    await page.getByLabel("Import mode").selectOption("merge");
    await btn(page, "Preview").click();
    await expect(btn(page, "Confirm import")).toBeDisabled();
    await page.getByRole("combobox", { name: "Milk" }).selectOption("milch");
    await expect(btn(page, "Confirm import")).toBeEnabled();
    await add(peer, "Bread");
    await btn(page, "Confirm import").click();
    await expect(page.getByRole("alert")).toContainText("The list changed");
    await btn(page,"Close").click();
    await expect(row(page,"Bread")).toBeVisible();
  } finally { await peer.close(); }
});

test("hiding a catalog item preserves the shopping row, undo expires after six seconds", async ({ page, server }) => {
  await setup(page, server);
  await add(page, "Coffee");
  await btn(page, "Settings").click();
  await btn(page, /^Products \d+$/).click();
  await btn(page, "Coffee pack").click();
  await page.getByLabel("Hide from suggestions").check();
  await btn(page, "Save").click();
  await expect(page.locator(".menu", { hasText: "Coffee" })).toContainText("Hidden");
  await btn(page, "Close").click();
  await page.locator("#query").fill("Coffee");
  await expect(page.locator(".option.free")).toHaveCount(1);
  await page.locator("#query").press("Escape");
  await expect(row(page,"Coffee")).toBeVisible();
  await page.clock.install();
  await row(page, "Coffee").click();
  await expect(btn(page, "Undo")).toBeVisible();
  await page.clock.fastForward(6100);
  await expect(btn(page, "Undo")).toHaveCount(0);
});

test("password changes invalidate other browsers", async ({ page, browser, server }) => {
  await setup(page, server);
  const peer = await otherPhone(browser, server);
  try {
    await btn(page, "Settings").click();
    await btn(page, "Change password").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Current password").fill(password);
    await dialog.getByLabel("New password").fill("replacement test password");
    await dialog.getByLabel("Confirm password").fill("replacement test password");
    await btn(dialog, "Change password").click();
    await expect(btn(page, "Sign in")).toBeVisible();
    await expect(btn(peer, "Sign in")).toBeVisible();
  } finally { await peer.close(); }
});

test("optional password setup, setting a password later, and removing it", async ({ page, browser, server }) => {
  await page.goto(server);
  await btn(page, "Continue without password").click();
  await expect(btn(page, "Offline ready")).toBeVisible();
  await expect(page.getByText("Your list is empty")).toBeVisible();
  await add(page, "Milk");
  const peer = await browser.newPage();
  try {
    await peer.goto(server);
    await expect(row(peer, "Milk")).toBeVisible();
    await btn(page, "Settings").click();
    await btn(page, "Clear local data").click();
    await expect(page.getByText("Local data cleared")).toBeVisible();
    await btn(page, "View list").click();
    await expect(row(page, "Milk")).toBeVisible();
    await btn(page, "Settings").click();
    await btn(page, "Set password").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("New password").fill(password);
    await dialog.getByLabel("Confirm password").fill(password);
    await btn(dialog, "Set password").click();
    await expect(btn(page, "Sign in")).toBeVisible();
    await expect(btn(peer, "Sign in")).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill(password);
    await btn(page, "Sign in").click();
    await expect(row(page, "Milk")).toBeVisible();
    await peer.getByLabel("Password", { exact: true }).fill(password);
    await btn(peer, "Sign in").click();
    await expect(row(peer, "Milk")).toBeVisible();
    await btn(page, "Settings").click();
    await btn(page, "Remove password").click();
    await dialog.getByLabel("Current password").fill("wrong password");
    await btn(dialog, "Remove password").click();
    await expect(dialog.getByRole("alert")).toContainText("Check your password");
    await dialog.getByLabel("Current password").fill(password);
    await btn(dialog, "Remove password").click();
    await expect(page.locator("#toast")).toContainText("Password removed");
    await expect(row(page, "Milk")).toBeVisible();
    await btn(page, "Settings").click();
    await expect(btn(page, "Set password")).toBeVisible();
    await expect(btn(page, "Clear local data")).toBeVisible();
    await btn(page, "Close").click();
    await peer.context().clearCookies();
    await peer.reload();
    await expect(row(peer, "Milk")).toBeVisible();
  } finally { await peer.close(); }
});
