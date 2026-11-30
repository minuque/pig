import { existsSync } from "node:fs"
import { cp, mkdir, readFile, realpath, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

import { run } from "./run.mjs"

const root = resolve(import.meta.dirname, "..")
const desktop = join(root, "apps/desktop")
const gateway = join(root, "packages/gateway")
const injectedGateway = join(desktop, "node_modules/@pig/gateway")
const webRoot = join(root, "apps/web/dist")

if (process.platform !== "win32") {
  throw new Error("pnpm release:win 只支持在 Windows 上打 NSIS 安装包")
}

// 外部：pnpm injected 在重建 dist 后会留下旧文件
async function syncInjectedGateway() {
  if (!existsSync(injectedGateway)) {
    throw new Error("未找到注入的 @pig/gateway，请先在仓库根目录执行 pnpm install")
  }

  const srcRoot = await realpath(gateway)
  const destRoot = await realpath(injectedGateway)
  const destDist = join(destRoot, "dist")

  if (srcRoot !== destRoot) {
    await rm(destDist, { recursive: true, force: true })
    await cp(join(srcRoot, "dist"), destDist, { recursive: true })
  }
}

async function assertDesktopGatewaySurface() {
  if (!existsSync(join(webRoot, "index.html"))) {
    throw new Error("缺少 apps/web/dist，无法写入 extraResources")
  }

  const { default: Gateway } = await import(
    pathToFileURL(join(injectedGateway, "dist/index.js")).href
  )
  const instance = new Gateway({ webRoot, port: 0 })
  const port = await instance.start()
  const origin = `http://127.0.0.1:${port}`

  try {
    const health = await fetch(`${origin}/health`)

    if (!health.ok) throw new Error(`/health ${health.status}`)
    const anonymous = await fetch(`${origin}/api/v1/platform/context-usage`)

    if (anonymous.status !== 401)
      throw new Error(`未认证的平台接口应返回 401，实际 ${anonymous.status}`)

    const probe = await fetch(`${origin}/api/v1/platform/context-usage`, {
      headers: { authorization: instance.authorizationHeader() },
    })

    if (probe.status !== 400) throw new Error(`/api/v1/platform/context-usage ${probe.status}`)
    await new Promise((resolveOpen, reject) => {
      const socket = new WebSocket(`${origin.replace(/^http/, "ws")}/api/v1/pi`, {
        headers: { authorization: instance.authorizationHeader() },
      })
      const timer = setTimeout(() => {
        socket.close()
        reject(new Error("WebSocket 升级超时"))
      }, 8_000)

      socket.addEventListener("open", () => {
        clearTimeout(timer)
        socket.close()
        resolveOpen()
      })
      socket.addEventListener("error", () => {
        clearTimeout(timer)
        reject(new Error("WebSocket 升级失败"))
      })
    })
  } finally {
    await instance.stop()
  }
}

const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8"))
const publish = Boolean(process.env.GH_TOKEN)

run("pnpm", ["--filter", "@pig/gateway", "build"], { cwd: root })

await syncInjectedGateway()

await assertDesktopGatewaySurface()

run("pnpm", ["exec", "tsc", "-p", "tsconfig.main.json"], { cwd: desktop })

await mkdir(join(desktop, "out/preload"), { recursive: true })

await cp(join(desktop, "src/preload/index.js"), join(desktop, "out/preload/index.js"))

run(
  "pnpm",
  [
    "exec",
    "electron-builder",
    "--win",
    "--x64",
    "--publish",
    publish ? "always" : "never",
    `-c.extraMetadata.version=${version}`,
  ],
  { cwd: desktop },
)

if (!publish) {
  console.info(
    `未设置 GH_TOKEN，没有上传。发版时把 release/Pig-${version}-x64-Setup.exe、同名 .blockmap 与 release/latest.yml 一起传到 v${version} 的 Release，应用内更新靠 latest.yml 发现新版本。`,
  )
}
