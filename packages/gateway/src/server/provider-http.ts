import { SettingsManager } from "@earendil-works/pi-coding-agent"
import { EnvHttpProxyAgent, install, setGlobalDispatcher, type Dispatcher } from "undici"

const DEFAULT_IDLE_TIMEOUT_MS = 300_000
const LOOPBACK_NO_PROXY = "127.0.0.1,localhost,::1"
let installed: Dispatcher | undefined
let globalsInstalled = false

export interface ProviderHttpOptions {
  cwd?: string
  agentDir?: string
}

function noProxy(): string {
  const fromEnv = process.env.NO_PROXY ?? process.env.no_proxy ?? ""
  return [fromEnv, LOOPBACK_NO_PROXY].filter((item) => item.length > 0).join(",")
}

function validProxyUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim()

  if (!trimmed) return undefined

  try {
    const url = new URL(trimmed)
    return url.protocol === "http:" || url.protocol === "https:" ? trimmed : undefined
  } catch {
    return undefined
  }
}

export function resolveProviderHttpConfig(options: ProviderHttpOptions = {}): {
  timeoutMs: number
  proxy?: string
} {
  const cwd = options.cwd ?? options.agentDir ?? process.cwd()
  const settings = SettingsManager.create(cwd, options.agentDir)
  let timeoutMs = DEFAULT_IDLE_TIMEOUT_MS

  try {
    timeoutMs = settings.getHttpIdleTimeoutMs()
  } catch {}

  const proxy = validProxyUrl(settings.getGlobalSettings().httpProxy)
  return { timeoutMs, ...(proxy ? { proxy } : {}) }
}

// 外部：与 Pi CLI 一样走 HTTPS_PROXY；直连 api.x.ai 在污染 DNS 上会 10s 连超时
export function installProviderHttp(options: ProviderHttpOptions = {}): void {
  if (installed) return
  reloadProviderHttp(options)
}

export function reloadProviderHttp(options: ProviderHttpOptions = {}): void {
  const previous = installed
  const { timeoutMs, proxy } = resolveProviderHttpConfig(options)
  const dispatcher = new EnvHttpProxyAgent({
    allowH2: false,
    bodyTimeout: timeoutMs,
    headersTimeout: timeoutMs,
    connect: { autoSelectFamilyAttemptTimeout: 2_000 },
    noProxy: noProxy(),
    ...(proxy ? { httpProxy: proxy, httpsProxy: proxy } : {}),
  })

  setGlobalDispatcher(dispatcher)

  if (!globalsInstalled) {
    install()
    globalsInstalled = true
  }

  installed = dispatcher

  if (previous && previous !== dispatcher) void previous.close().catch(() => undefined)
}
