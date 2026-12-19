import { test, expect, btn, setup, add } from "../support.js";

test("About shows the same build after an offline reload and language switch", async ({ page, server }) => {
  await setup(page, server);
  await btn(page, "Settings").click();
  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
  const build = page.getByRole("dialog").locator("code");
  await expect(build).toHaveText(/^sha-[0-9a-f]{7}(-dirty)?$/);
  const buildID = await build.innerText();

  await page.context().setOffline(true);
  await page.reload();
  await btn(page, "Settings").click();
  await page.getByLabel("Language").selectOption("de");
  await expect(page.getByRole("heading", { name: "Über Grocio" })).toBeVisible();
  await expect(build).toHaveText(buildID);
});

test("Settings close button aligns directly over the Settings icon", async ({ page, server }) => {
  await setup(page, server);
  await add(page, "Milk");
  const settingsBtn = btn(page, "Settings");
  const settingsBox = await settingsBtn.boundingBox();
  expect(settingsBox).not.toBeNull();

  await settingsBtn.click();
  const dialog = page.getByRole("dialog");
  const closeBtn = btn(dialog, "Close");
  await expect(closeBtn).toBeVisible();
  await expect(dialog).toHaveCSS("opacity", "1");
  await expect(dialog).toHaveCSS("transform", "none");

  const closeBox = await closeBtn.boundingBox();
  expect(closeBox).not.toBeNull();
  expect(Math.abs(closeBox.x - settingsBox.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(closeBox.y - settingsBox.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(closeBox.width - settingsBox.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(closeBox.height - settingsBox.height)).toBeLessThanOrEqual(1);

  await btn(dialog, /^Products \d+$/).click();
  await expect(page.getByRole("heading", { name: "Products" })).toBeVisible();
  const subCloseBox = await closeBtn.boundingBox();
  expect(Math.abs(subCloseBox.x - settingsBox.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(subCloseBox.y - settingsBox.y)).toBeLessThanOrEqual(1);

  await closeBtn.click();
  await expect(dialog).toBeHidden();

  await btn(page, "Edit item · Milk · 1 l").click();
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toHaveAttribute("data-sheet", "settings");
});
