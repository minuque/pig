import { _electron as electron, type ElectronApplication } from "@playwright/test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const desktopRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../apps/desktop")
const desktopRequire = createRequire(join(desktopRoot, "package.json"))

const LIVE_DEV_ENV = new Set([
  // 外部：tsx 的 --tsconfig 按子进程 cwd 解析相对路径，传给桌面进程会崩
  "TSX_TSCONFIG_PATH",
  "ELECTRON_RUN_AS_NODE",
  "PIG_CDP",
  "PIG_VITE_PORT",
  "PIG_GATEWAY_ORIGIN",
  "GATEWAY_TARGET",
  "GATEWAY_TOKEN",
])

export function electronExecutable(): string {
  const value: unknown = desktopRequire("electron")

  if (typeof value !== "string" || value.length === 0) {
    throw new Error("未解析到 Electron 可执行文件")
  }

  return value
}

export function electronPackageVersion(): string {
  const value: unknown = desktopRequire("electron/package.json")

  if (!value || typeof value !== "object" || !("version" in value))
    throw new Error("未读到 Electron 包版本")
  const version: unknown = Reflect.get(value, "version")

  if (typeof version !== "string" || version.length === 0) throw new Error("Electron 包版本无效")
  return version
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer()

    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      server.close(() => {
        if (address && typeof address === "object") resolvePort(address.port)
        else reject(new Error("取不到空闲端口"))
      })
    })
  })
}

export type DesktopLaunch = {
  app: ElectronApplication
  vitePort: number | undefined
  home: string
  close(): Promise<void>
}

export async function launchDesktop(
  options: {
    dev?: boolean
    sessionDir?: string
    workspaceDir?: string
    env?: Record<string, string>
    colorScheme?: "light" | "dark"
    timeout?: number
  } = {},
): Promise<DesktopLaunch> {
  const temp = await mkdtemp(join(tmpdir(), "pig-desktop-"))
  const userData = join(temp, "user-data")
  const home = options.sessionDir ?? join(temp, "home")

  await mkdir(home, { recursive: true })

  if (!options.sessionDir) {
    await writeFile(join(home, "preferences.json"), JSON.stringify({ onboarded: true }))
  }

  const vitePort = options.dev ? await freePort() : undefined
  const env: Record<string, string> = {}

  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !LIVE_DEV_ENV.has(key)) env[key] = value
  }

  const app = await electron.launch({
    executablePath: electronExecutable(),
    args: [
      ".",
      `--user-data-dir=${userData}`,
      ...(vitePort ? ["--", "--dev", `--port=${vitePort}`] : []),
    ],
    cwd: desktopRoot,
    env: {
      ...env,
      PIG_CDP: "0",
      PIG_BACKGROUND: "1",
      PIG_SESSION_DIR: home,
      PIG_HOME: home,
      PIG_CWD: options.workspaceDir ?? home,
      ...options.env,
    },
    ...(options.colorScheme ? { colorScheme: options.colorScheme } : {}),
    ...(options.timeout ? { timeout: options.timeout } : {}),
  })

  return {
    app,
    vitePort,
    home,
    async close() {
      try {
        await app.close()
      } finally {
        await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
      }
    },
  }
}
