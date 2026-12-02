import { stat } from "node:fs/promises"
import { isAbsolute } from "node:path"
import {
  ipcMain,
  shell,
  type BrowserWindow,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from "electron"

let closeGuarded = false
let closeAllowed = false

export function allowWindowClose(): void {
  closeAllowed = true
}

export function guardWindowClose(window: BrowserWindow): void {
  window.on("close", (event) => {
    if (!closeGuarded || closeAllowed) return
    event.preventDefault()
    window.webContents.send("pig:window:close-requested")
  })
}

export function registerWindowControls(getWindow: () => BrowserWindow | undefined): void {
  const owned = (event: IpcMainEvent | IpcMainInvokeEvent) => {
    const window = getWindow()

    if (!window || window.isDestroyed() || event.sender !== window.webContents) return undefined
    return window
  }

  ipcMain.on("pig:window:minimize", (event) => owned(event)?.minimize())

  ipcMain.on("pig:window:toggle-maximize", (event) => {
    const window = owned(event)

    if (!window) return

    if (window.isMaximized()) window.unmaximize()
    else window.maximize()
  })

  ipcMain.on("pig:window:close", (event) => owned(event)?.close())

  ipcMain.on("pig:window:force-close", (event) => {
    const window = owned(event)

    if (!window) return
    allowWindowClose()
    window.close()
  })

  ipcMain.on("pig:window:close-guard", (event, guarded: unknown) => {
    if (owned(event)) closeGuarded = guarded === true
  })

  ipcMain.handle("pig:window:is-maximized", (event) => owned(event)?.isMaximized() ?? false)

  ipcMain.handle("pig:shell:open-path", async (event, path: unknown) => {
    if (!owned(event) || typeof path !== "string" || !isAbsolute(path)) return false
    const info = await stat(path).catch(() => undefined)

    if (!info?.isDirectory()) return false
    return (await shell.openPath(path)) === ""
  })
}
