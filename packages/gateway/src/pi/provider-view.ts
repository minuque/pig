import type { ModelRuntime } from "@earendil-works/pi-coding-agent"
import type {
  CompactionDefaultsView,
  ModelCompactionOverride,
  ModelCostView,
  ProviderView,
  ThinkingLevel,
} from "@pig/protocol"

export type ModelRuntimeLike = Awaited<ReturnType<typeof ModelRuntime.create>>

export type RuntimeProvider = ReturnType<ModelRuntimeLike["getProviders"]>[number]

export type RuntimeModel = ReturnType<ModelRuntimeLike["getModels"]>[number]

export type ProviderAuthStatus = ReturnType<ModelRuntimeLike["getProviderAuthStatus"]>

export const THINKING_LEVELS = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const satisfies readonly ThinkingLevel[]

export function projectProvider(
  provider: RuntimeProvider,
  status: ProviderAuthStatus,
  models: readonly RuntimeModel[],
  thinkingLevels: Readonly<Record<string, string>>,
  kind: ProviderView["kind"],
  hint: string | null = null,
  enabledModels?: readonly string[],
  storedConfig: Record<string, unknown> = {},
  compactionOverrides: Readonly<Record<string, ModelCompactionOverride>> = {},
): ProviderView {
  const apiKey = Boolean(provider.auth.apiKey?.login)
  const oauth = Boolean(provider.auth.oauth)
  const api = models[0]?.api
  const headers = stringMapOf(provider.headers) ?? stringMapOf(storedConfig.headers)
  const authHeader = booleanOf(recordOf(provider).authHeader) ?? booleanOf(storedConfig.authHeader)
  const thinkingFormat =
    thinkingFormatOf(recordOf(models[0]).compat) ?? thinkingFormatOf(storedConfig.compat)
  const storedModels = Array.isArray(storedConfig.models) ? storedConfig.models.map(recordOf) : []
  return {
    id: provider.id,
    name: provider.name,
    ...(provider.baseUrl ? { baseUrl: provider.baseUrl } : {}),
    ...(api ? { api } : {}),
    kind,
    ...(headers ? { headers } : {}),
    ...(authHeader !== undefined ? { authHeader } : {}),
    ...(thinkingFormat ? { compat: { thinkingFormat } } : {}),
    capabilities: {
      apiKey,
      oauth,
      ambient: Boolean(provider.auth.apiKey && !apiKey && !oauth),
    },
    status: {
      configured: status.configured,
      source: status.source ?? null,
      hint: status.configured ? hint : null,
    },
    models: models.map((model) => {
      const modelKey = `${provider.id}/${model.id}`
      const level = thinkingLevels[modelKey]
      const compactionOverride = compactionOverrides[modelKey]
      const cost =
        costOf(model.cost) ?? costOf(storedModels.find((item) => item.id === model.id)?.cost)
      return {
        id: model.id,
        name: model.name,
        ...(model.input ? { input: [...model.input] } : {}),
        reasoning: Boolean(model.reasoning),
        contextWindow: model.contextWindow,
        maxTokens: model.maxTokens,
        ...(model.samplingParams ? { samplingParams: { ...model.samplingParams } } : {}),
        ...(isThinkingLevel(level) ? { thinkingLevel: level } : {}),
        ...(compactionOverride ? { compactionOverride } : {}),
        ...(cost ? { cost } : {}),
        enabled: isModelEnabled(enabledModels, provider.id, model.id),
      }
    }),
  }
}

export function extractCompactionOverrides(raw: unknown): Record<string, ModelCompactionOverride> {
  const result: Record<string, ModelCompactionOverride> = {}

  for (const [modelKey, value] of Object.entries(recordOf(raw))) {
    const entry = recordOf(value)
    const next: ModelCompactionOverride = {}

    if (
      typeof entry.reserveTokens === "number" &&
      Number.isSafeInteger(entry.reserveTokens) &&
      entry.reserveTokens >= 0
    ) {
      next.reserveTokens = entry.reserveTokens
    }

    if (
      typeof entry.keepRecentTokens === "number" &&
      Number.isSafeInteger(entry.keepRecentTokens) &&
      entry.keepRecentTokens >= 0
    ) {
      next.keepRecentTokens = entry.keepRecentTokens
    }

    if (next.reserveTokens !== undefined || next.keepRecentTokens !== undefined) {
      result[modelKey] = next
    }
  }

  return result
}

export function compactionContextOf(
  settings: {
    getGlobalSettings?: () => unknown
    getCompactionSettings?: () => CompactionDefaultsView
  },
  defaults: CompactionDefaultsView,
): { overrides: Record<string, ModelCompactionOverride>; defaults: CompactionDefaultsView } {
  const globalCompaction = recordOf(recordOf(settings.getGlobalSettings?.()).compaction)
  let resolvedDefaults = defaults

  try {
    const resolved = settings.getCompactionSettings?.()

    if (resolved) {
      resolvedDefaults = {
        reserveTokens: resolved.reserveTokens,
        keepRecentTokens: resolved.keepRecentTokens,
      }
    }
  } catch {}

  return {
    overrides: extractCompactionOverrides(globalCompaction.modelOverrides),
    defaults: resolvedDefaults,
  }
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function booleanOf(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined
}

function stringMapOf(value: unknown): Record<string, string> | undefined {
  const entries = Object.entries(recordOf(value)).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function thinkingFormatOf(compat: unknown): string | undefined {
  const format = recordOf(compat).thinkingFormat
  return typeof format === "string" && format ? format : undefined
}

function costOf(value: unknown): ModelCostView | undefined {
  const cost = recordOf(value)

  if (typeof cost.input !== "number" || typeof cost.output !== "number") return undefined
  return {
    input: cost.input,
    output: cost.output,
    ...(typeof cost.cacheRead === "number" ? { cacheRead: cost.cacheRead } : {}),
    ...(typeof cost.cacheWrite === "number" ? { cacheWrite: cost.cacheWrite } : {}),
  }
}

// 外部：Pi 的模型引用支持 provider/model、裸 id，以及 `:thinkingLevel` 后缀
function matchesModelRef(pattern: string, providerId: string, modelId: string) {
  const ref = pattern.toLowerCase()
  const colon = ref.lastIndexOf(":")
  const bareRef = colon > 0 && isThinkingLevel(ref.slice(colon + 1)) ? ref.slice(0, colon) : ref
  return bareRef === `${providerId}/${modelId}`.toLowerCase() || bareRef === modelId.toLowerCase()
}

export function isModelEnabled(
  enabledModels: readonly string[] | undefined,
  providerId: string,
  modelId: string,
): boolean {
  if (enabledModels === undefined) return true
  return enabledModels.some((pattern) => matchesModelRef(pattern, providerId, modelId))
}

export function toggleEnabledModel(
  enabledModels: readonly string[] | undefined,
  allModels: readonly { provider: string; id: string }[],
  providerId: string,
  modelId: string,
  enabled: boolean,
): string[] | undefined {
  const current =
    enabledModels === undefined
      ? allModels.map((model) => `${model.provider}/${model.id}`)
      : [...enabledModels]
  const next = enabled
    ? [
        ...current.filter((pattern) => !matchesModelRef(pattern, providerId, modelId)),
        `${providerId}/${modelId}`,
      ]
    : current.filter((pattern) => !matchesModelRef(pattern, providerId, modelId))
  const coversAll = allModels.every((model) =>
    next.some((pattern) => matchesModelRef(pattern, model.provider, model.id)),
  )
  return coversAll ? undefined : next
}

export function isThinkingLevel(value: unknown): value is ThinkingLevel {
  return typeof value === "string" && (THINKING_LEVELS as readonly string[]).includes(value)
}
