import { chromium, type Browser, type Page } from "@playwright/test"

import { electronPackageVersion, launchDesktop } from "../support/desktop.js"
import { newBenchContext, prepareBenchPage, WORKBENCH_TIMEOUT_MS } from "./measure.js"

export type BenchRuntime = "desktop" | "web"

export type ProcessMemorySample = {
  totalMb: number
  rendererMb: number
  gatewayMb: number
  gpuMb: number
  mainMb: number
}

export type BenchSession = {
  page: Page
  origin: string
  size(): Promise<{ width: number; height: number }>
  setSize(width: number, height: number): Promise<void>
  sampleMemory?(): Promise<ProcessMemorySample | null>
  close(): Promise<void>
}

export type BenchHarness = {
  runtime: BenchRuntime
  runtimeLabel: string
  open(): Promise<BenchSession>
  close(): Promise<void>
}

export async function createWebHarness(options: {
  headed: boolean
  origin: string
  workspaceId: string
}): Promise<BenchHarness> {
  const browser: Browser = await chromium.launch({ headless: !options.headed })
  return {
    runtime: "web",
    runtimeLabel: `chromium ${browser.version()}`,
    async open() {
      const context = await newBenchContext(browser)
      const page = await context.newPage()
      await prepareBenchPage(page, options.workspaceId)
      return {
        page,
        origin: options.origin,
        size: async () => {
          const size = page.viewportSize()

          if (!size) throw new Error("viewport size unavailable")
          return size
        },
        setSize: async (width, height) => {
          await page.setViewportSize({ width, height })
        },
        async close() {
          await context.close()
        },
      }
    },
    async close() {
      await browser.close()
    },
  }
}

export async function createDesktopHarness(options: {
  workspaceId: string
  workspaceDir: string
  sessionDir: string
}): Promise<BenchHarness> {
  let runtimeLabel = `electron ${electronPackageVersion()}`
  return {
    runtime: "desktop",
    get runtimeLabel() {
      return runtimeLabel
    },
    async open() {
      const desktop = await launchDesktop({
        sessionDir: options.sessionDir,
        workspaceDir: options.workspaceDir,
        env: { PIG_BENCH: "1" },
        colorScheme: "light",
        timeout: 60_000,
      })
      const { app } = desktop
      const dispose = () => desktop.close()

      try {
        const page = await app.firstWindow({ timeout: WORKBENCH_TIMEOUT_MS })
        const origin = await app.evaluate(
          (_electron, name) => process.env[name] ?? "",
          "PIG_GATEWAY_ORIGIN",
        )

        if (!origin) throw new Error("桌面端未写出 Gateway 地址")

        const versions = await app.evaluate(() => ({
          electron: String(Reflect.get(process.versions, "electron") ?? ""),
          chrome: String(Reflect.get(process.versions, "chrome") ?? ""),
        }))

        runtimeLabel = `electron ${versions.electron} chromium ${versions.chrome}`
        await prepareBenchPage(page, options.workspaceId, { reducedMotion: false })
        return {
          page,
          origin,
          size: async (): Promise<{ width: number; height: number }> =>
            app.evaluate(({ BrowserWindow }) => {
              const win = BrowserWindow.getAllWindows()[0]

              if (!win) throw new Error("桌面窗口不存在")
              const [width = 0, height = 0] = win.getSize()
              return { width, height }
            }),
          setSize: async (width, height) => {
            await app.evaluate(
              ({ BrowserWindow }, dims) => {
                BrowserWindow.getAllWindows()[0]?.setSize(dims.width, dims.height)
              },
              { width, height },
            )
          },
          sampleMemory: async () => {
            const cdp = await page.context().newCDPSession(page)

            await cdp.send("HeapProfiler.collectGarbage")
            await cdp.detach()
            return app.evaluate(({ app }) => {
              let totalMb = 0
              let rendererMb = 0
              let gatewayMb = 0
              let gpuMb = 0
              let mainMb = 0

              for (const metric of app.getAppMetrics()) {
                const kb = metric.memory.privateBytes ?? metric.memory.workingSetSize
                const mb = Number.isFinite(kb) ? kb / 1024 : 0

                totalMb += mb

                if (metric.type === "Browser") mainMb += mb
                else if (metric.type === "Tab") rendererMb += mb
                else if (metric.type === "GPU") gpuMb += mb
                else if (metric.name === "pig-gateway") gatewayMb += mb
              }

              return { totalMb, rendererMb, gatewayMb, gpuMb, mainMb }
            })
          },
          close: dispose,
        }
      } catch (error) {
        await dispose()
        throw error
      }
    },
    async close() {
      return
    },
  }
}
