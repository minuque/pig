import { PI_BUILTIN_TOOLS, PI_DEFAULT_TOOLS } from "@pig/protocol"

import type {
  PiCacheWarmingMode,
  PiCodemodeMode,
  PiSettingsView,
  PiSteeringMode,
  PiTimeoutSetting,
  PiTransport,
} from "@/types/common-type.js"

export { PI_BUILTIN_TOOLS, PI_DEFAULT_TOOLS }

export const STEERING_MODES = ["one-at-a-time", "all"] as const satisfies readonly PiSteeringMode[]

export const CACHE_WARMING_MODES = [
  "idle",
  "streaming",
  "off",
] as const satisfies readonly PiCacheWarmingMode[]

export const TRANSPORTS = [
  "auto",
  "sse",
  "websocket",
  "websocket-cached",
] as const satisfies readonly PiTransport[]

export const CODEMODE_MODES = ["on", "only"] as const satisfies readonly PiCodemodeMode[]

export const PI_DEFAULT_THINKING_BUDGETS = {
  minimal: 1024,
  low: 2048,
  medium: 8192,
  high: 16384,
} as const

export const PI_SETTINGS_DEFAULTS: Omit<PiSettingsView, "file" | "defaultShellPath"> = {
  compaction: {
    enabled: true,
    reserveTokens: 16_384,
    keepRecentTokens: 20_000,
  },
  steeringMode: "one-at-a-time",
  cacheWarming: "idle",
  transport: "auto",
  httpProxy: "",
  httpIdleTimeoutMs: 300_000,
  websocketConnectTimeoutMs: 15_000,
  images: {
    autoResize: true,
    blockImages: false,
  },
  retry: {
    enabled: true,
    maxRetries: 3,
    baseDelayMs: 2_000,
    maxAgentDelayMs: 60_000,
    provider: {
      timeoutMs: null,
      maxRetries: null,
      maxRetryDelayMs: 60_000,
    },
  },
  shellPath: "",
  shellCommandPrefix: "",
  thinkingBudgets: {
    minimal: null,
    low: null,
    medium: null,
    high: null,
  },
  defaultTools: null,
  codemode: {
    mode: "on",
    inlineBudget: 3_000,
  },
  hideThinkingBlock: false,
}

export function parseNonNegativeInt(
  raw: string,
): { ok: true; value: number | null } | { ok: false } {
  const trimmed = raw.trim()

  if (!trimmed) return { ok: true, value: null }

  if (!/^\d+$/.test(trimmed)) return { ok: false }
  const parsed = Number(trimmed)

  if (!Number.isSafeInteger(parsed) || parsed < 0) return { ok: false }
  return { ok: true, value: parsed }
}

export function parseTimeoutInput(
  raw: string,
): { ok: true; value: PiTimeoutSetting | null } | { ok: false } {
  const trimmed = raw.trim()

  if (!trimmed) return { ok: true, value: null }

  if (trimmed.toLowerCase() === "disabled" || trimmed === "0") {
    return { ok: true, value: "disabled" }
  }

  if (!/^\d+$/.test(trimmed)) return { ok: false }
  const parsed = Number(trimmed)

  if (!Number.isSafeInteger(parsed) || parsed <= 0) return { ok: false }
  return { ok: true, value: parsed }
}

export function formatTimeoutInput(value: PiTimeoutSetting): string {
  return value === "disabled" ? "disabled" : String(value)
}

export function validateHttpProxy(raw: string): boolean {
  const trimmed = raw.trim()

  if (!trimmed) return true

  try {
    const url = new URL(trimmed)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

export function isDefaultToolsCustom(tools: readonly string[] | null): boolean {
  if (tools === null) return false
  const known = new Set<string>(PI_BUILTIN_TOOLS)
  return tools.some((entry) => entry.startsWith("+") || entry.startsWith("-") || !known.has(entry))
}

export function selectedBuiltinTools(tools: readonly string[] | null): string[] {
  return tools === null ? [...PI_DEFAULT_TOOLS] : [...tools]
}

export function toggleBuiltinTool(
  tools: readonly string[] | null,
  name: string,
  checked: boolean,
): string[] | null {
  const nextSet = new Set(selectedBuiltinTools(tools))

  if (checked) nextSet.add(name)
  else nextSet.delete(name)

  const next = PI_BUILTIN_TOOLS.filter((tool) => nextSet.has(tool))
  const isDefault =
    next.length === PI_DEFAULT_TOOLS.length &&
    PI_DEFAULT_TOOLS.every((tool, index) => next[index] === tool)

  return isDefault ? null : [...next]
}

export function parseCustomToolsInput(raw: string): string[] | null {
  const entries = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)

  if (entries.length === 0) return null
  return [...new Set(entries)]
}
