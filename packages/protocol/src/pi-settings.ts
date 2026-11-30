export type PiSteeringMode = "one-at-a-time" | "all"

export type PiCacheWarmingMode = "off" | "streaming" | "idle"

export type PiTransport = "auto" | "sse" | "websocket" | "websocket-cached"

export type PiCodemodeMode = "on" | "only"

export type PiTimeoutSetting = number | "disabled"

export const PI_BUILTIN_TOOLS = [
  "read",
  "bash",
  "powershell",
  "edit",
  "write",
  "grep",
  "find",
  "ls",
  "codemode",
  "tool_search",
] as const

export const PI_DEFAULT_TOOLS = ["read", "bash", "edit", "write"] as const

export interface PiCompactionSettingsView {
  enabled: boolean
  reserveTokens: number
  keepRecentTokens: number
}

export interface PiProviderRetrySettingsView {
  timeoutMs: number | null
  maxRetries: number | null
  maxRetryDelayMs: number
}

export interface PiRetrySettingsView {
  enabled: boolean
  maxRetries: number
  baseDelayMs: number
  maxAgentDelayMs: number
  provider: PiProviderRetrySettingsView
}

export interface PiImagesSettingsView {
  autoResize: boolean
  blockImages: boolean
}

export interface PiThinkingBudgetsView {
  minimal: number | null
  low: number | null
  medium: number | null
  high: number | null
}

export interface PiCodemodeSettingsView {
  mode: PiCodemodeMode
  inlineBudget: number
}

export interface PiSettingsView {
  file: string
  defaultShellPath: string | null
  compaction: PiCompactionSettingsView
  steeringMode: PiSteeringMode
  cacheWarming: PiCacheWarmingMode
  transport: PiTransport
  httpProxy: string
  httpIdleTimeoutMs: PiTimeoutSetting
  websocketConnectTimeoutMs: PiTimeoutSetting
  images: PiImagesSettingsView
  retry: PiRetrySettingsView
  shellPath: string
  shellCommandPrefix: string
  thinkingBudgets: PiThinkingBudgetsView
  defaultTools: string[] | null
  codemode: PiCodemodeSettingsView
  hideThinkingBlock: boolean
}

export interface PiSettingsPatch {
  compaction?: {
    enabled?: boolean | null
    reserveTokens?: number | null
    keepRecentTokens?: number | null
  }
  steeringMode?: PiSteeringMode | null
  cacheWarming?: PiCacheWarmingMode | null
  transport?: PiTransport | null
  httpProxy?: string | null
  httpIdleTimeoutMs?: PiTimeoutSetting | null
  websocketConnectTimeoutMs?: PiTimeoutSetting | null
  images?: {
    autoResize?: boolean | null
    blockImages?: boolean | null
  }
  retry?: {
    enabled?: boolean | null
    maxRetries?: number | null
    baseDelayMs?: number | null
    maxAgentDelayMs?: number | null
    provider?: {
      timeoutMs?: number | null
      maxRetries?: number | null
      maxRetryDelayMs?: number | null
    }
  }
  shellPath?: string | null
  shellCommandPrefix?: string | null
  thinkingBudgets?: {
    minimal?: number | null
    low?: number | null
    medium?: number | null
    high?: number | null
  }
  defaultTools?: string[] | null
  codemode?: {
    mode?: PiCodemodeMode | null
    inlineBudget?: number | null
  }
  hideThinkingBlock?: boolean | null
}
