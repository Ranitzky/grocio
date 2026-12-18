import { test, expect, btn, row, setup, add, otherPhone, password } from "../support.js";

test("the HTTPS error links to the deployment guide in both languages", async ({ page, server }) => {
  const guide = "https://github.com/Ranitzky/grocio#unraid-with-nginx-proxy-manager";
  await page.route("http://grocio.test/**", async route => {
    const url = new URL(new URL(route.request().url()).pathname, server);
    const response = await route.fetch({ url: url.href });
    await route.fulfill({ response });
  });
  await page.goto("http://grocio.test/");
  await expect(page.getByRole("heading", { name: "Open Grocio over HTTPS to continue." })).toBeVisible();
  await expect(page.getByRole("link", { name: "HTTPS setup guide" })).toHaveAttribute("href", guide);
  await btn(page, "Deutsch").click();
  await expect(page.getByRole("link", { name: "HTTPS-Anleitung öffnen" })).toHaveAttribute("href", guide);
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
  await btn(page, "Continue").click();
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
