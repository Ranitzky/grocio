import { test, expect, btn, setup } from "../support.js";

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
