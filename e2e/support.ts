import type { Page } from "@playwright/test";
import { createSeedItems, STORAGE_KEY } from "../src/lib/grocio";

type SeedPayload = {
  items: ReturnType<typeof createSeedItems>;
  storageKey: string;
  seededFlag: string;
};

export async function gotoSeededApp(page: Page) {
  const seedPayload: SeedPayload = {
    items: createSeedItems(),
    storageKey: STORAGE_KEY,
    seededFlag: "grocio:e2e-seeded"
  };

  await page.addInitScript((payload: SeedPayload) => {
    if (!window.sessionStorage.getItem(payload.seededFlag)) {
      window.localStorage.clear();
      window.localStorage.setItem(payload.storageKey, JSON.stringify(payload.items));
      window.sessionStorage.setItem(payload.seededFlag, "1");
    }
  }, seedPayload);

  await page.goto("/");
}
