import { availableParallelism } from "node:os";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2))),
  // Each worker has its own copy of the app, so tests from the same file can run side by side too
  fullyParallel: true,
  // The HTML report is for CI, which uploads it when a check fails
  reporter: [["list"], ["html", { open: "never" }]],
  forbidOnly: true,
  use: {
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  projects: [
    { name: "app", grepInvert: /@speed/ },
    // Timings are only fair when nothing else is running
    { name: "speed", grep: /@speed/, dependencies: ["app"], workers: 1 },
  ],
});
