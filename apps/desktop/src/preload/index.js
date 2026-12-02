// 外部：preload 以 sandbox 脚本加载，没有 ESM 加载器，只能 require。
// oxlint-disable-next-line typescript/no-require-imports -- sandbox preload 只能 require
const { contextBridge, ipcRenderer } = require("electron")
const GATEWAY_ORIGIN_ARG_PREFIX = "--pig-gateway-origin="

function stampDesktopPlatform() {
  const platform = process.platform

  if (platform !== "darwin" && platform !== "win32" && platform !== "linux") return

  if (!document.documentElement) return
  document.documentElement.dataset.pigDesktopPlatform = platform
}

function stampGatewayOrigin() {
  const arg = process.argv.find((item) => item.startsWith(GATEWAY_ORIGIN_ARG_PREFIX))

  if (!arg) return

  try {
    const url = new URL(arg.slice(GATEWAY_ORIGIN_ARG_PREFIX.length))

    if (url.protocol !== "http:" || url.hostname !== "127.0.0.1") return

    if (!document.documentElement) return
    document.documentElement.dataset.pigGatewayOrigin = url.origin
  } catch {}
}

function stamp() {
  stampDesktopPlatform()
  stampGatewayOrigin()
}

contextBridge.exposeInMainWorld("pigDesktop", {
  setThemeColor(color) {
    ipcRenderer.send("pig:theme-color", color)
  },
  openPath(path) {
    return ipcRenderer.invoke("pig:shell:open-path", path)
  },
  update: {
    getState() {
      return ipcRenderer.invoke("pig:update:state")
    },
    check() {
      return ipcRenderer.invoke("pig:update:check")
    },
    download() {
      return ipcRenderer.invoke("pig:update:download")
    },
    install() {
      return ipcRenderer.invoke("pig:update:install")
    },
    setAuto(value) {
      return ipcRenderer.invoke("pig:update:set-auto", Boolean(value))
    },
    onChange(listener) {
      const handler = (_event, state) => listener(state)

      ipcRenderer.on("pig:update:changed", handler)
      return () => ipcRenderer.removeListener("pig:update:changed", handler)
    },
  },
  window: {
    minimize() {
      ipcRenderer.send("pig:window:minimize")
    },
    toggleMaximize() {
      ipcRenderer.send("pig:window:toggle-maximize")
    },
    close() {
      ipcRenderer.send("pig:window:close")
    },
    forceClose() {
      ipcRenderer.send("pig:window:force-close")
    },
    setCloseGuard(guarded) {
      ipcRenderer.send("pig:window:close-guard", Boolean(guarded))
    },
    onCloseRequested(listener) {
      const handler = () => listener()

      ipcRenderer.on("pig:window:close-requested", handler)
      return () => ipcRenderer.removeListener("pig:window:close-requested", handler)
    },
    isMaximized() {
      return ipcRenderer.invoke("pig:window:is-maximized")
    },
    onMaximizedChange(listener) {
      const handler = (_event, value) => listener(Boolean(value))

      ipcRenderer.on("pig:window:maximized", handler)
      return () => ipcRenderer.removeListener("pig:window:maximized", handler)
    },
  },
})

stamp()

document.addEventListener("DOMContentLoaded", stamp)
