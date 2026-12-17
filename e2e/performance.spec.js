import { get } from "node:http";
import { test, expect, setup } from "./support.js";

test("mobile startup and p95 input-to-paint under network delay", async ({ page, server }) => {
  test.setTimeout(60000);
  await setup(page, server);
  const assets = ["/", "/style.css", "/app.js", "/i18n.js", "/locales.js", "/ui.js", "/sync.js", "/settings.js", "/transfer.js",
    "/mark.svg", "/mark-192.png", "/mark-512.png", "/groceries.svg", "/sw.js", "/manifest.webmanifest"];
  let bytes = 0;
  for (const asset of assets) {
    const result = await new Promise((resolve, reject) => {
      get(server + asset, { headers: { "Accept-Encoding": "gzip" } }, response => {
        let size = 0;
        response.on("data", chunk => { size += chunk.length; });
        response.on("end", () => resolve({ size, encoding: response.headers["content-encoding"] }));
        response.on("error", reject);
      }).on("error", reject);
    });
    expect(result.encoding).toBe("gzip");
    bytes += result.size;
  }
  expect(bytes).toBeLessThanOrEqual(100 * 1024);
  await page.evaluate(async () => {
    const { api } = await import("/sync.js");
    const { rev } = await api("state");
    const data = await api("export");
    data.products = Array.from({ length: 1000 }, (_, i) =>
      ({ id: "p" + i, name: "Product " + i, category: data.categories[i % 6].id, unit: "pc" }));
    data.items = data.products.slice(0, 100).map(p => ({ id: p.id, amount: 1, unit: "pc" }));
    const payload = { data, rev, mode: "replace" };
    const { confirm } = await api("preview", payload);
    await api("import", { ...payload, confirm });
  });
  await expect(page.locator(".row")).toHaveCount(100);
  let writes = 0;
  await page.route("**/api/edit", async route => {
    writes++;
    await new Promise(resolve => setTimeout(resolve, 350));
    await route.continue().catch(() => {});
  });
  const result = await page.evaluate(async () => {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    const query = document.getElementById("query");
    const measure = async (act, ready) => {
      const start = performance.now();
      act();
      while (!ready()) {
        if (performance.now() - start > 1000) throw new Error("Missing UI response");
        await frame();
      }
      await frame();
      await frame();
      return performance.now() - start;
    };
    const search = [], check = [];
    query.focus();
    for (let i = 0; i < 100; i++) {
      const text = "Product " + (900 + i);
      search.push(await measure(() => {
        query.value = text;
        query.dispatchEvent(new Event("input", { bubbles: true }));
      }, () => document.querySelector(".option")?.textContent.includes(text)));
    }
    query.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    for (let i = 0; i < 100; i++) {
      const item = document.querySelector(".check-item");
      check.push(await measure(() => item.click(), () => document.querySelectorAll(".row").length === 99 - i));
    }
    const p95 = values => Math.round(values.sort((a,b) => a-b)[94] * 10) / 10;
    return { search: p95(search), check: p95(check) };
  });
  console.log("gzip bytes", bytes, "p95 ms", result);
  expect(writes).toBeGreaterThan(0);
  expect(result.search).toBeLessThan(100);
  expect(result.check).toBeLessThan(100);
});
