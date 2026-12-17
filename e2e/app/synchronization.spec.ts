import { test, expect, btn, row, setup, add, otherPhone } from "../support.js";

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
