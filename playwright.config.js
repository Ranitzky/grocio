import { defineConfig, devices } from "@playwright/test";

const projects = [
  ["desktop-chromium", "Desktop Chrome"],
  ["mobile-chromium", "Pixel 7"],
  ["desktop-webkit", "Desktop Safari"],
  ["mobile-webkit", "iPhone 13"],
];

export default defineConfig({
  testDir: "./e2e",
  timeout: 35000,
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { trace: "retain-on-failure" },
  projects: [
    ...projects.map(([name, device]) => ({ name, testMatch: "**/app/*.spec.ts", use: devices[device] })),
    { name: "performance", testMatch: "**/performance.spec.js", use: devices["Pixel 7"], dependencies: projects.map(([name]) => name) },
  ],
});
