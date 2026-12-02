import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { app, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from "electron"
import updaterModule from "electron-updater"
import { allowWindowClose } from "./window-controls.js"

export type UpdatePhase =
  | "idle"
  | "checking"
  | "latest"
  | "available"
  | "downloading"
  | "ready"
  | "error"

export interface UpdateState {
  supported: boolean
  auto: boolean
  phase: UpdatePhase
  failure?: "check" | "download"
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

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000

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

export function registerUpdater(
  getWindow: () => BrowserWindow | undefined,
  stopChildren: () => Promise<void>,
): void {
  const { autoUpdater } = updaterModule
  const file = join(app.getPath("userData"), "update.json")
  const stored = readStoredUpdate(file)
  const version = app.getVersion()
  const feed = devFeed()
  const supported = process.platform === "win32" && (app.isPackaged || Boolean(feed))
  let updatedFrom =
    stored.lastVersion && stored.lastVersion !== version ? stored.lastVersion : undefined
  let state: UpdateState = {
    supported,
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

  const fail = (error: unknown) => {
    console.error("[updater]", error)

    if (state.phase === "error") return
    set({ phase: "error", failure: state.phase === "downloading" ? "download" : "check" })
  }

  const owned = (event: IpcMainInvokeEvent) => {
    const window = getWindow()
    return Boolean(window && !window.isDestroyed() && event.sender === window.webContents)
  }

  async function check(): Promise<void> {
    if (!supported || ["checking", "downloading", "ready"].includes(state.phase)) return
    set({ phase: "checking" })

    try {
      await autoUpdater.checkForUpdates()
    } catch (error) {
      fail(error)
    } finally {
      set({ checkedAt: Date.now() })
    }
  }

  async function download(): Promise<void> {
    set({ phase: "downloading", progress: 0 })

    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      fail(error)
    }
  }

  persist()

  if (supported) {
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
    autoUpdater.on("error", fail)
  }

  ipcMain.handle("pig:update:state", (event) => {
    if (!owned(event)) return undefined
    const snapshot = { ...state, ...(updatedFrom ? { updatedFrom } : {}) }
    updatedFrom = undefined
    return snapshot
  })

  ipcMain.handle("pig:update:check", (event) => (owned(event) ? check() : undefined))

  ipcMain.handle("pig:update:download", (event) =>
    owned(event) && supported && state.phase === "available" ? download() : undefined,
  )

  ipcMain.handle("pig:update:install", async (event) => {
    if (!owned(event) || state.phase !== "ready") return
    allowWindowClose()

    if (!feed) {
      getWindow()?.hide()
      await stopChildren()
      autoUpdater.quitAndInstall(true, true)
      app.quit()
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

    if (value && state.phase === "available" && supported) void download()
  })

  if (!supported) return

  setInterval(() => {
    if (state.auto) void check()
  }, CHECK_INTERVAL_MS).unref()

  if (state.auto) void check()
}
