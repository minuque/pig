import { defineConfig, devices } from "@playwright/test"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const evidence = process.env.PIG_EVIDENCE === "1"

export default defineConfig({
  testDir: dirname(fileURLToPath(import.meta.url)),
  testMatch: "**/*.spec.ts",
  testIgnore: ["electron/**"],
  timeout: 90_000,
  expect: {
    timeout: 15_000,
    toHaveScreenshot: { maxDiffPixels: 200 },
  },
  fullyParallel: true,
  workers: 4,
  retries: process.env.CI && !evidence ? 2 : 0,
  forbidOnly: true,
  globalSetup: resolve(root, "e2e/global-setup.ts"),
  reporter: [
    ["list"],
    [
      "html",
      {
        open: "never",
        outputFolder: resolve(root, "playwright-report"),
      },
    ],
    ...(evidence ? [["json", { outputFile: resolve(root, "evidence/report.json") }] as const] : []),
  ],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    reducedMotion: evidence ? "no-preference" : "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: evidence ? "on" : "off",
  },
  projects: [{ name: "chromium" }],
})
