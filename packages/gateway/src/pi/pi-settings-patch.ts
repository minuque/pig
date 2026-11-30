import type {
  PiCacheWarmingMode,
  PiCodemodeMode,
  PiSettingsPatch,
  PiSteeringMode,
  PiTimeoutSetting,
  PiTransport,
} from "@pig/protocol"

export class PiSettingsError extends Error {
  constructor(
    readonly status: 400 | 409,
    readonly code: "INVALID_REQUEST" | "INVALID_SETTINGS_JSON",
  ) {
    super(code)
  }
}

export const STEERING_MODES = new Set<PiSteeringMode>(["one-at-a-time", "all"])
export const CACHE_WARMING_MODES = new Set<PiCacheWarmingMode>(["off", "streaming", "idle"])
export const TRANSPORTS = new Set<PiTransport>(["auto", "sse", "websocket", "websocket-cached"])
export const CODEMODE_MODES = new Set<PiCodemodeMode>(["on", "only"])

const TOP_KEYS = new Set([
  "compaction",
  "steeringMode",
  "cacheWarming",
  "transport",
  "httpProxy",
  "httpIdleTimeoutMs",
  "websocketConnectTimeoutMs",
  "images",
  "retry",
  "shellPath",
  "shellCommandPrefix",
  "thinkingBudgets",
  "defaultTools",
  "codemode",
  "hideThinkingBlock",
])
const COMPACTION_KEYS = new Set(["enabled", "reserveTokens", "keepRecentTokens"])
const IMAGES_KEYS = new Set(["autoResize", "blockImages"])
const RETRY_KEYS = new Set(["enabled", "maxRetries", "baseDelayMs", "maxAgentDelayMs", "provider"])
const PROVIDER_RETRY_KEYS = new Set(["timeoutMs", "maxRetries", "maxRetryDelayMs"])
const THINKING_BUDGET_KEYS = new Set(["minimal", "low", "medium", "high"])
const CODEMODE_KEYS = new Set(["mode", "inlineBudget"])

function invalidRequest(): PiSettingsError {
  return new PiSettingsError(400, "INVALID_REQUEST")
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function assertKeys(record: Record<string, unknown>, allowed: ReadonlySet<string>): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) throw invalidRequest()
  }
}

function assertRecordField(
  value: unknown,
  allowed: ReadonlySet<string>,
): Record<string, unknown> | undefined {
  if (value === undefined) return undefined

  if (!isRecord(value)) throw invalidRequest()
  assertKeys(value, allowed)
  return value
}

function assertBoolOrNull(value: unknown): boolean | null | undefined {
  if (value === undefined || value === null || typeof value === "boolean") return value
  throw invalidRequest()
}

function assertEnumOrNull<T extends string>(
  value: unknown,
  allowed: ReadonlySet<T>,
): T | null | undefined {
  if (value === undefined || value === null) return value

  if (typeof value === "string" && allowed.has(value as T)) return value as T
  throw invalidRequest()
}

function assertIntOrNull(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return value

  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) return value
  throw invalidRequest()
}

function assertTimeoutOrNull(value: unknown): PiTimeoutSetting | null | undefined {
  if (value === undefined || value === null) return value

  if ((typeof value === "string" && value.trim().toLowerCase() === "disabled") || value === 0) {
    return "disabled"
  }

  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return value
  throw invalidRequest()
}

function assertHttpProxyOrNull(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return value

  if (typeof value !== "string") throw invalidRequest()
  const trimmed = value.trim()

  if (!trimmed) return null

  let url: URL

  try {
    url = new URL(trimmed)
  } catch {
    throw invalidRequest()
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") throw invalidRequest()
  return trimmed
}

function assertStringOrNull(value: unknown, trim: boolean): string | null | undefined {
  if (value === undefined || value === null) return value

  if (typeof value !== "string") throw invalidRequest()

  if (!value.trim()) return null
  return trim ? value.trim() : value
}

function assertToolsOrNull(value: unknown): string[] | null | undefined {
  if (value === undefined || value === null) return value

  if (!Array.isArray(value)) throw invalidRequest()
  const out: string[] = []
  const seen = new Set<string>()

  for (const item of value) {
    if (typeof item !== "string") throw invalidRequest()
    const trimmed = item.trim()

    if (!trimmed) throw invalidRequest()

    if (!seen.has(trimmed)) {
      seen.add(trimmed)
      out.push(trimmed)
    }
  }

  return out
}

type DefinedProps<T extends Record<string, unknown>> = {
  [K in keyof T]?: Exclude<T[K], undefined>
}

function defined<T extends Record<string, unknown>>(entries: T): DefinedProps<T> {
  const out: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) out[key] = value
  }

  return out as DefinedProps<T>
}

export function validatePiSettingsPatch(raw: unknown): PiSettingsPatch {
  if (!isRecord(raw)) throw invalidRequest()
  assertKeys(raw, TOP_KEYS)

  const compactionRaw = assertRecordField(raw.compaction, COMPACTION_KEYS)
  const imagesRaw = assertRecordField(raw.images, IMAGES_KEYS)
  const retryRaw = assertRecordField(raw.retry, RETRY_KEYS)
  const providerRaw = retryRaw
    ? assertRecordField(retryRaw.provider, PROVIDER_RETRY_KEYS)
    : undefined
  const budgetsRaw = assertRecordField(raw.thinkingBudgets, THINKING_BUDGET_KEYS)
  const codemodeRaw = assertRecordField(raw.codemode, CODEMODE_KEYS)

  return defined({
    compaction: compactionRaw
      ? defined({
          enabled: assertBoolOrNull(compactionRaw.enabled),
          reserveTokens: assertIntOrNull(compactionRaw.reserveTokens),
          keepRecentTokens: assertIntOrNull(compactionRaw.keepRecentTokens),
        })
      : undefined,
    steeringMode: assertEnumOrNull(raw.steeringMode, STEERING_MODES),
    cacheWarming: assertEnumOrNull(raw.cacheWarming, CACHE_WARMING_MODES),
    transport: assertEnumOrNull(raw.transport, TRANSPORTS),
    httpProxy: assertHttpProxyOrNull(raw.httpProxy),
    httpIdleTimeoutMs: assertTimeoutOrNull(raw.httpIdleTimeoutMs),
    websocketConnectTimeoutMs: assertTimeoutOrNull(raw.websocketConnectTimeoutMs),
    images: imagesRaw
      ? defined({
          autoResize: assertBoolOrNull(imagesRaw.autoResize),
          blockImages: assertBoolOrNull(imagesRaw.blockImages),
        })
      : undefined,
    retry: retryRaw
      ? defined({
          enabled: assertBoolOrNull(retryRaw.enabled),
          maxRetries: assertIntOrNull(retryRaw.maxRetries),
          baseDelayMs: assertIntOrNull(retryRaw.baseDelayMs),
          maxAgentDelayMs: assertIntOrNull(retryRaw.maxAgentDelayMs),
          provider: providerRaw
            ? defined({
                timeoutMs: assertIntOrNull(providerRaw.timeoutMs),
                maxRetries: assertIntOrNull(providerRaw.maxRetries),
                maxRetryDelayMs: assertIntOrNull(providerRaw.maxRetryDelayMs),
              })
            : undefined,
        })
      : undefined,
    shellPath: assertStringOrNull(raw.shellPath, true),
    shellCommandPrefix: assertStringOrNull(raw.shellCommandPrefix, false),
    thinkingBudgets: budgetsRaw
      ? defined({
          minimal: assertIntOrNull(budgetsRaw.minimal),
          low: assertIntOrNull(budgetsRaw.low),
          medium: assertIntOrNull(budgetsRaw.medium),
          high: assertIntOrNull(budgetsRaw.high),
        })
      : undefined,
    defaultTools: assertToolsOrNull(raw.defaultTools),
    codemode: codemodeRaw
      ? defined({
          mode: assertEnumOrNull(codemodeRaw.mode, CODEMODE_MODES),
          inlineBudget: assertIntOrNull(codemodeRaw.inlineBudget),
        })
      : undefined,
    hideThinkingBlock: assertBoolOrNull(raw.hideThinkingBlock),
  })
}

function applyEntry(target: Record<string, unknown>, key: string, value: unknown): void {
  if (value === undefined) return

  if (value === null) delete target[key]
  else target[key] = value
}

function applyNested(
  parent: Record<string, unknown>,
  key: string,
  patch: Record<string, unknown> | undefined,
  mutate?: (target: Record<string, unknown>) => void,
): void {
  if (!patch) return
  const next = isRecord(parent[key]) ? { ...parent[key] } : {}

  for (const [entryKey, value] of Object.entries(patch)) applyEntry(next, entryKey, value)
  mutate?.(next)

  if (Object.keys(next).length > 0) parent[key] = next
  else delete parent[key]
}

export function applyPiSettingsPatch(
  current: Record<string, unknown>,
  patch: PiSettingsPatch,
): Record<string, unknown> {
  const next = { ...current }

  applyNested(next, "compaction", patch.compaction)
  applyEntry(next, "steeringMode", patch.steeringMode)
  applyEntry(next, "cacheWarming", patch.cacheWarming)
  applyEntry(next, "transport", patch.transport)
  applyEntry(next, "httpProxy", patch.httpProxy)
  applyEntry(next, "httpIdleTimeoutMs", patch.httpIdleTimeoutMs)
  applyEntry(next, "websocketConnectTimeoutMs", patch.websocketConnectTimeoutMs)
  applyNested(next, "images", patch.images)

  if (patch.retry) {
    const { provider, ...retryRest } = patch.retry
    applyNested(next, "retry", retryRest, (retryObj) => applyNested(retryObj, "provider", provider))
  }

  applyEntry(next, "shellPath", patch.shellPath)
  applyEntry(next, "shellCommandPrefix", patch.shellCommandPrefix)
  applyNested(next, "thinkingBudgets", patch.thinkingBudgets)
  applyEntry(next, "defaultTools", patch.defaultTools)
  applyNested(next, "codemode", patch.codemode)
  applyEntry(next, "hideThinkingBlock", patch.hideThinkingBlock)
  return next
}

export function applyModelCompactionOverride(
  current: Record<string, unknown>,
  modelKey: string,
  patch: { reserveTokens?: number | null; keepRecentTokens?: number | null },
): Record<string, unknown> {
  const next = { ...current }
  const entryPatch = defined({
    reserveTokens: patch.reserveTokens,
    keepRecentTokens: patch.keepRecentTokens,
  })

  if (Object.keys(entryPatch).length === 0) return next

  applyNested(next, "compaction", {}, (compaction) => {
    applyNested(compaction, "modelOverrides", {}, (overrides) => {
      applyNested(overrides, modelKey, entryPatch)
    })
  })
  return next
}
