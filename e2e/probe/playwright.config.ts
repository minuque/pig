import { defineConfig, devices } from "@playwright/test"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, "../..")

export default defineConfig({
  testDir: here,
  testMatch: "*.probe.ts",
  outputDir: resolve(root, "test-results/probe"),
  timeout: 120_000,
  workers: 1,
  retries: 0,
  globalSetup: resolve(root, "e2e/global-setup.ts"),
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    reducedMotion: "no-preference",
    screenshot: "on",
    trace: "on",
    video: "on",
  },
  projects: [{ name: "chromium" }],
})
