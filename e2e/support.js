import { test as base, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { createInterface } from "node:readline";

export { expect };
export const password = "shared local test password";
export const test = base.extend({
  server: async ({}, use, info) => {
    const dir = info.outputPath("data");
    await mkdir(dir, { recursive: true });
    const child = spawn("./bin/grocio", { env: {
      ...process.env, GROCIO_DATA: dir, GROCIO_LOCAL: "1", GROCIO_AUTH: "password", PORT: "0",
    } });
    try {
      const [line] = await once(createInterface({ input: child.stderr }), "line");
      if (!line.includes("listening on")) throw new Error(line);
      await use("http://" + line.split(" ").at(-1));
    } finally {
      if (child.exitCode === null) {
        const exit = once(child, "exit");
        child.kill();
        await exit;
      }
    }
  },
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const btn = (page, name) => page.getByRole("button", { name, exact: true });
export const row = (page, name) => page.locator(".check-item").filter({ hasText: name });
export async function setup(page, server) {
  await page.goto(server);
  await btn(page, "Continue").click();
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await btn(page, "Create my list").click();
  await expect(btn(page, "Offline ready")).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}
export async function add(page, name) {
  await page.locator("#query").fill(name);
  await page.locator("#query").press("Enter");
  await page.locator("#query").press("Escape");
  await expect(btn(page, "Offline ready")).toBeVisible();
  await expect(page.locator("#toast")).toContainText("Added");
}
export async function otherPhone(browser, server) {
  const page = await browser.newPage();
  await page.goto(server);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await btn(page, "Sign in").click();
  await expect(page.locator("#list")).toBeVisible();
  return page;
}
