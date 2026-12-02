import { BrowserWindow, nativeTheme, shell, type Input } from "electron"

import { installExternalLinks } from "./external-links.js"
import { gatewayOriginArg, isBackgroundWindow, isDesktopBench } from "./urls.js"
import { stripNativeMenu, windowChromeFor } from "./window-chrome.js"
import {
  DEFAULT_WINDOW_SIZE,
  captureWindowState,
  type WindowFrame,
  type WindowState,
} from "./window-state.js"

const SAVE_DEBOUNCE_MS = 300
const BENCH_WINDOW_BOUND = 80

export type CreateMainWindowOptions = {
  gatewayOrigin?: string
  frame?: WindowFrame
  persistState?: (state: WindowState) => void
}

export function createMainWindow(
  preloadPath: string,
  options: CreateMainWindowOptions = {},
): BrowserWindow {
  const chrome = windowChromeFor(process.platform)
  const frame = options.frame ?? { ...DEFAULT_WINDOW_SIZE, isMaximized: false }
  const bench = isDesktopBench()
  const background = isBackgroundWindow()
  const window = new BrowserWindow({
    title: "pig",
    width: frame.width,
    height: frame.height,
    ...(frame.x !== undefined && frame.y !== undefined ? { x: frame.x, y: frame.y } : {}),
    show: false,
    skipTaskbar: background,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#121216" : "#fcfcfd",
    ...chrome,
    webPreferences: {
      ...chrome.webPreferences,
      preload: preloadPath,
      ...(options.gatewayOrigin
        ? { additionalArguments: [gatewayOriginArg(options.gatewayOrigin)] }
        : {}),
    },
  })

  stripNativeMenu(window)
  stampDesktopPlatform(window)
  attachDevTools(window)
  installExternalLinks(window.webContents, (url) => {
    void shell.openExternal(url)
  })

  const sendMaximized = (): void => {
    window.webContents.send("pig:window:maximized", window.isMaximized())
  }

  window.on("maximize", sendMaximized)
  window.on("unmaximize", sendMaximized)

  if (options.persistState && !bench && !background) {
    persistWindowState(window, options.persistState)
  }

  if (bench) window.setPosition(BENCH_WINDOW_BOUND, BENCH_WINDOW_BOUND)

  if (bench || background) window.webContents.setBackgroundThrottling(false)

  if (background) {
    window.setOpacity(0)
    window.setIgnoreMouseEvents(true)
  }

  if (frame.isMaximized && !bench && !background) window.maximize()

  if (background) window.showInactive()
  else window.show()
  return window
}

function persistWindowState(
  window: BrowserWindow,
  persistState: (state: WindowState) => void,
): void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined

    if (window.isDestroyed()) return
    persistState(captureWindowState(window))
  }
  const schedule = (): void => {
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(flush, SAVE_DEBOUNCE_MS)
  }

  window.on("resize", schedule)
  window.on("move", schedule)
  window.on("close", flush)
}

function attachDevTools(window: BrowserWindow): void {
  window.webContents.on("before-input-event", (event, input) => {
    if (!isToggleDevToolsShortcut(input)) return
    event.preventDefault()
    window.webContents.toggleDevTools()
  })
}

function isToggleDevToolsShortcut(input: Input): boolean {
  if (input.type !== "keyDown") return false

  if (input.key === "F12") return true

  if (input.key.toLowerCase() !== "i") return false

  if (process.platform === "darwin") return Boolean(input.meta && input.alt && !input.control)
  return Boolean(input.control && input.shift && !input.meta)
}

const DESKTOP_PLATFORMS = new Set(["darwin", "win32", "linux"])

// 外部：html 解析会掉 preload 先写的标记，dom-ready 再写一次
function stampDesktopPlatform(window: BrowserWindow): void {
  const platform = process.platform

  if (!DESKTOP_PLATFORMS.has(platform)) return
  const script = `document.documentElement.dataset.pigDesktopPlatform=${JSON.stringify(platform)}`
  window.webContents.on("dom-ready", () => {
    void window.webContents.executeJavaScript(script)
  })
}
