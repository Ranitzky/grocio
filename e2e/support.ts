import type { Page } from "@playwright/test";
import { createSeedItems, STORAGE_KEY } from "../src/lib/grocio";

type SeedPayload = {
  items: ReturnType<typeof createSeedItems>;
  storageKey: string;
};

export async function gotoSeededApp(page: Page) {
  const seedPayload: SeedPayload = {
    items: createSeedItems(),
    storageKey: STORAGE_KEY
  };

  await page.addInitScript((payload: SeedPayload) => {
    window.localStorage.clear();
    window.localStorage.setItem(payload.storageKey, JSON.stringify(payload.items));
  }, seedPayload);

  await page.goto("/");
}
