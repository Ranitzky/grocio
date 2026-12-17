import { test, expect, btn, row, setup, add, otherPhone, password } from "../support.js";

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
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto(server);
  const skipPassword = btn(page, "Continue without password");
  await expect(skipPassword).toBeInViewport({ ratio: 1 });
  await skipPassword.click();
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
