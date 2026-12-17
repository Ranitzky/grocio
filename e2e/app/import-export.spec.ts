import { readFile } from "node:fs/promises";
import { test, expect, btn, row, setup, add, otherPhone } from "../support.js";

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
