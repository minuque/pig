import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { app, ipcMain, net, type BrowserWindow, type IpcMainInvokeEvent } from "electron"
import updaterModule from "electron-updater"

export type UpdatePhase =
  "idle" | "checking" | "latest" | "available" | "downloading" | "ready" | "error"

export interface UpdateState {
  supported: boolean
  manual: boolean
  auto: boolean
  phase: UpdatePhase
  version: string
  latest?: string
  progress: number
  checkedAt?: number
  updatedFrom?: string
}

interface StoredUpdate {
  auto: boolean
  lastVersion?: string
}

const LATEST_API = "https://api.github.com/repos/minuque/pig/releases/latest"
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

export function isNewer(candidate: string, current: string): boolean {
  const parse = (value: string) => value.replace(/^v/, "").split(/[.-]/).slice(0, 3).map(Number)
  const [a, b] = [parse(candidate), parse(current)]

  for (let i = 0; i < 3; i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)

    if (diff) return diff > 0
  }

  return false
}

export function readStoredUpdate(file: string): StoredUpdate {
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<StoredUpdate>
    return {
      auto: raw.auto !== false,
      ...(typeof raw.lastVersion === "string" ? { lastVersion: raw.lastVersion } : {}),
    }
  } catch {
    return { auto: true }
  }
}

function devFeed(): string | undefined {
  return app.isPackaged ? undefined : process.env["PIG_UPDATE_FEED"]?.trim() || undefined
}

function supportsInstall(): boolean {
  if (devFeed()) return process.platform !== "darwin"

  if (!app.isPackaged) return false

  if (process.platform === "win32") return true
  return process.platform === "linux" && Boolean(process.env["APPIMAGE"])
}

export function registerUpdater(getWindow: () => BrowserWindow | undefined): void {
  const { autoUpdater } = updaterModule
  const file = join(app.getPath("userData"), "update.json")
  const stored = readStoredUpdate(file)
  const version = app.getVersion()
  const manual = app.isPackaged && process.platform === "darwin"
  const install = supportsInstall()
  const feed = devFeed()
  let updatedFrom =
    stored.lastVersion && stored.lastVersion !== version ? stored.lastVersion : undefined
  let state: UpdateState = {
    supported: install || manual,
    manual,
    auto: stored.auto,
    phase: "idle",
    version,
    progress: 0,
  }

  const persist = () => {
    try {
      writeFileSync(file, JSON.stringify({ auto: state.auto, lastVersion: version }))
    } catch (error) {
      console.error("[updater] 写入更新设置失败", error)
    }
  }

  const set = (patch: Partial<UpdateState>) => {
    state = { ...state, ...patch }
    const window = getWindow()

    if (window && !window.isDestroyed()) window.webContents.send("pig:update:changed", state)
  }

  const owned = (event: IpcMainInvokeEvent) => {
    const window = getWindow()
    return Boolean(window && !window.isDestroyed() && event.sender === window.webContents)
  }

  async function checkManual(): Promise<void> {
    const response = await net.fetch(LATEST_API, {
      headers: { accept: "application/vnd.github+json" },
    })

    if (!response.ok) throw new Error(`GitHub ${response.status}`)
    const { tag_name: tag } = (await response.json()) as { tag_name?: string }
    const latest = tag?.replace(/^v/, "")

    if (latest && isNewer(latest, version)) set({ phase: "available", latest })
    else set({ phase: "latest" })
  }

  async function check(): Promise<void> {
    if (!state.supported || ["checking", "downloading", "ready"].includes(state.phase)) return
    set({ phase: "checking" })

    try {
      if (manual) await checkManual()
      else await autoUpdater.checkForUpdates()
    } catch (error) {
      console.error("[updater] 检查更新失败", error)
      set({ phase: "error" })
    } finally {
      set({ checkedAt: Date.now() })
    }
  }

  async function download(): Promise<void> {
    set({ phase: "downloading", progress: 0 })

    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      console.error("[updater] 下载更新失败", error)
      set({ phase: "error" })
    }
  }

  persist()

  if (install) {
    if (feed) {
      const config = join(app.getPath("userData"), "dev-app-update.yml")
      writeFileSync(
        config,
        `provider: generic\nurl: ${feed}\nupdaterCacheDirName: pig-updater-dev\n`,
      )
      autoUpdater.forceDevUpdateConfig = true
      autoUpdater.updateConfigPath = config
    }

    autoUpdater.autoDownload = state.auto
    autoUpdater.autoInstallOnAppQuit = !feed
    autoUpdater.on("update-available", (info) =>
      set({ phase: state.auto ? "downloading" : "available", latest: info.version, progress: 0 }),
    )
    autoUpdater.on("update-not-available", () => set({ phase: "latest" }))
    autoUpdater.on("download-progress", (info) =>
      set({ phase: "downloading", progress: info.percent }),
    )
    autoUpdater.on("update-downloaded", (info) =>
      set({ phase: "ready", latest: info.version, progress: 100 }),
    )
    autoUpdater.on("error", (error) => {
      console.error("[updater]", error)
      set({ phase: "error" })
    })
  }

  ipcMain.handle("pig:update:state", (event) => {
    if (!owned(event)) return undefined
    const snapshot = { ...state, ...(updatedFrom ? { updatedFrom } : {}) }
    updatedFrom = undefined
    return snapshot
  })

  ipcMain.handle("pig:update:check", (event) => (owned(event) ? check() : undefined))

  ipcMain.handle("pig:update:download", (event) =>
    owned(event) && install && state.phase === "available" ? download() : undefined,
  )

  ipcMain.handle("pig:update:install", (event) => {
    if (!owned(event) || state.phase !== "ready") return

    if (!feed) {
      autoUpdater.quitAndInstall()
      return
    }

    writeFileSync(file, JSON.stringify({ auto: state.auto, lastVersion: `${version}-dev` }))
    console.info("[updater] 开发模式不运行安装程序，重新运行 pnpm dev:desktop 查看更新后提示")
    app.quit()
  })

  ipcMain.handle("pig:update:set-auto", (event, value: unknown) => {
    if (!owned(event) || typeof value !== "boolean") return
    autoUpdater.autoDownload = value
    set({ auto: value })
    persist()

    if (value && state.phase === "available" && install) void download()
  })

  if (!state.supported) return

  setInterval(() => {
    if (state.auto) void check()
  }, CHECK_INTERVAL_MS).unref()

  if (state.auto) void check()
}
