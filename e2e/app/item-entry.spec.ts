import { test, expect, btn, row, setup, add } from "../support.js";

test("the list and one row of suggestions fit above the keyboard", async ({ page, server }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  await setup(page, server);
  await add(page, "Apple");
  await page.evaluate(() => {
    const sheet = [...document.styleSheets].find(sheet => sheet.href?.endsWith("/style.css"))!;
    sheet.insertRule(":root { --dock-safe-bottom: 34px; }", sheet.cssRules.length);
  });
  const query = page.locator("#query");
  await query.fill("Wasc");
  const free = page.getByRole("option", { name: "Add “Wasc”" });
  await expect(free).toBeVisible();

  // Model Safari keeping the layout viewport tall while the keyboard shrinks and pans the visual viewport.
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperties(viewport, {
      height: { configurable: true, value: 327 },
      offsetTop: { configurable: true, value: 90 },
    });
    viewport.dispatchEvent(new Event("resize"));
  });

  const picker = page.locator("#picker");
  const content = page.locator("#content");
  const searchbar = page.locator("#searchbar");
  const pickerBox = (await picker.boundingBox())!;
  const searchBox = (await searchbar.boundingBox())!;
  const freeBox = (await free.boundingBox())!;
  expect.soft(417 - searchBox.y - searchBox.height, "gap above the keyboard").toBe(8);
  expect.soft(freeBox.y + freeBox.height, "free-text option fits inside the picker")
    .toBeLessThanOrEqual(pickerBox.y + pickerBox.height);
  const listBox = (await content.boundingBox())!;
  expect(listBox.y).toBe(90);
  expect(listBox.y + listBox.height).toBeLessThanOrEqual(pickerBox.y);
  await expect(row(page, "Apple")).toBeInViewport({ ratio: 1 });

  await query.fill("");
  const longPickerBox = (await picker.boundingBox())!;
  expect(longPickerBox.y).toBe(pickerBox.y);
  expect((await searchbar.boundingBox())!.y).toBe(searchBox.y);
  expect(await picker.evaluate(el => el.scrollWidth > el.clientWidth && el.scrollHeight === el.clientHeight)).toBe(true);

  // Also model browsers that shrink the layout viewport with the keyboard (interactive-widget=resizes-content).
  await page.evaluate(() => {
    const viewport = window.visualViewport as unknown as Record<string, unknown>;
    delete viewport.height;
    delete viewport.offsetTop;
  });
  await page.setViewportSize({ width: 430, height: 517 });
  await expect.poll(async () => {
    const box = (await searchbar.boundingBox())!;
    return Math.round(517 - box.y - box.height);
  }, { message: "gap above keyboard after layout resize" }).toBe(8);
  await expect(row(page, "Apple")).toBeInViewport({ ratio: 1 });

  await query.press("Escape");
  await page.setViewportSize({ width: 430, height: 932 });
  await expect.poll(async () => {
    const box = (await searchbar.boundingBox())!;
    return Math.round(932 - box.y - box.height);
  }).toBe(52);
});

test("keyboard selection, clearing and free text keep the input ready for the next item", async ({ page, server }) => {
  await setup(page, server);
  const input = page.getByRole("combobox");
  const picker = page.getByRole("listbox");
  await input.focus();
  await input.press("ArrowUp");
  await expect(picker.getByRole("option", { selected: true })).toBeInViewport({ ratio: 0.99 });
  expect(await picker.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);

  await input.fill("Mil");
  await expect(input).not.toHaveAttribute("aria-activedescendant");
  await expect.poll(() => picker.evaluate(el => el.scrollLeft)).toBe(0);
  await input.press("ArrowDown");
  await expect(picker.getByRole("option", { selected: true })).toHaveText("Milk");
  await input.press("Enter");
  await expect(btn(page, "Edit item · Milk · 1 l")).toBeInViewport();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await input.fill("Milch");
  await btn(page, "Add").click();
  await expect(btn(page, "Edit item · Milk · 2 l")).toBeInViewport();
  await expect(input).toBeFocused();

  await input.fill("A".repeat(120));
  await expect(page.locator(".option.free")).toBeInViewport({ ratio: 0.99 });
  await btn(page, "Clear input").click();
  await expect(input).toHaveValue("");
  await expect(input).toBeFocused();
  await input.fill("Mil");
  await input.press("Enter");
  await expect(btn(page, "Edit item · Mil · 1 pc")).toBeVisible();
  await input.press("Escape");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await expect(picker).toBeHidden();
});

test("suggestions and list scroll independently, newly added items stay reachable", async ({ page, server, isMobile }) => {
  await page.setViewportSize({ width: 390, height: 465 });
  await setup(page, server);
  const input = page.locator("#query");
  const content = page.locator("#content");
  const picker = page.locator("#picker");
  for (const name of ["Tomato", "Apple", "Milk", "Bread"]) {
    await input.fill(name);
    await input.press("Enter");
    await expect(row(page, name)).toBeInViewport({ ratio: 1 });
  }
  const position = await content.evaluate(el => el.scrollTop);
  expect(position).toBeGreaterThan(0);
  if (isMobile) {
    await picker.evaluate(el => el.scrollTo(el.scrollWidth, 0));
  } else {
    await btn(page, "More suggestions").click();
  }
  await expect.poll(() => picker.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  expect(await content.evaluate(el => el.scrollTop)).toBe(position);
  const carrot = picker.getByRole("option", { name: "Carrot" });
  if (isMobile) await carrot.tap();
  else await carrot.click();
  await expect(row(page, "Carrot")).toBeInViewport({ ratio: 1 });
  expect(await picker.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await expect(input).toBeFocused();
  await input.fill("Tom");
  const tomato = picker.getByRole("option", { name: /Tomato 1 pc/ });
  if (isMobile) await tomato.tap();
  else await tomato.click();
  await expect(input).toBeFocused();
  await expect(btn(page, "Edit item · Tomato · 2 pc")).toBeInViewport({ ratio: 1 });
  // Start without an addition toast so closing the picker changes the available list height.
  await expect(btn(page, "Offline ready")).toBeVisible();
  await page.reload();
  await input.fill("Br");
  await content.evaluate(el => el.scrollTo(0, el.scrollHeight));
  await expect(row(page, "Bread")).toBeInViewport({ ratio: 1 });
  await expect(picker).toBeVisible();
  await row(page, "Bread").click();
  await expect(row(page, "Bread")).toHaveCount(0);
  await expect(btn(page, "Undo")).toBeVisible();
});
