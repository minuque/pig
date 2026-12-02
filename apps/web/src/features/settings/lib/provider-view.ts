import type {
  CustomModelInput,
  CustomProviderInput,
  ModelParamsPatch,
  ProviderModelView,
  ProviderView,
  ThinkingLevel,
} from "@/types/common-type.js"
import type {
  DefaultModelOption,
  ModelParamsFormState,
  ProviderBadge,
  ProviderGroup,
  ProviderSourceText,
  SamplingParamRow,
} from "@/types/provider-type.js"

export const THINKING_LEVELS: ThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]

export const THINKING_FORMATS = ["openai", "zai", "qwen", "qwen-chat-template"] as const

const GROUP_ORDER = ["connected", "builtin", "custom"] as const

export function groupProviders(providers: ProviderView[], query: string): ProviderGroup[] {
  const q = query.trim().toLowerCase()
  const matched = q
    ? providers.filter(
        (provider) =>
          provider.name.toLowerCase().includes(q) || provider.id.toLowerCase().includes(q),
      )
    : providers
  const buckets: Record<(typeof GROUP_ORDER)[number], ProviderView[]> = {
    connected: [],
    builtin: [],
    custom: [],
  }

  for (const provider of matched) {
    if (provider.status.configured) buckets.connected.push(provider)
    else if (provider.kind === "custom") buckets.custom.push(provider)
    else buckets.builtin.push(provider)
  }

  return GROUP_ORDER.filter((id) => buckets[id].length > 0).map((id) => ({
    id,
    providers: buckets[id],
  }))
}

export function providerSourceText(
  status: Pick<ProviderView["status"], "configured" | "source">,
): ProviderSourceText {
  switch (status.source) {
    case "stored":
    case "runtime":
      return "app"
    case "environment":
      return "environment"
    case "models_json_key":
    case "models_json_command":
      return "modelsJson"
    default:
      return "none"
  }
}

export function providerStatusBadge(provider: ProviderView, authorizing: boolean): ProviderBadge {
  if (authorizing) return "authorizing"
  return provider.status.configured ? "connected" : "disconnected"
}

export function modelMeta(model: ProviderModelView): string {
  const context =
    model.contextWindow >= 10_000
      ? `${Math.round(model.contextWindow / 1000)}K`
      : String(model.contextWindow)
  const parts = [context]

  if (model.reasoning) parts.push("reasoning")

  if (model.cost && (model.cost.input > 0 || model.cost.output > 0))
    parts.push(`$${model.cost.input}/$${model.cost.output}`)
  return parts.join(" · ")
}

export function defaultModelKey(provider: string, modelId: string): string {
  return `${provider}/${modelId}`
}

export function defaultModelOptions(providers: ProviderView[]): DefaultModelOption[] {
  return providers
    .filter((provider) => provider.status.configured)
    .flatMap((provider) =>
      provider.models
        .filter((model) => model.enabled)
        .map((model) => ({ key: defaultModelKey(provider.id, model.id), provider, model })),
    )
}

export function filterModels(models: ProviderModelView[], query: string): ProviderModelView[] {
  const q = query.trim().toLowerCase()
  return q
    ? models.filter(
        (model) => model.name.toLowerCase().includes(q) || model.id.toLowerCase().includes(q),
      )
    : models
}

export interface CustomModelDraft {
  id: string
  name: string
  contextWindow: string
  maxTokens: string
  reasoning: boolean
  image: boolean
  costInput: string
  costOutput: string
  samplingParams?: Record<string, unknown>
}

export interface CustomProviderDraft {
  id: string
  name: string
  baseUrl: string
  api: string
  apiKey: string
  authHeader: boolean
  thinkingFormat: string
  headers: SamplingParamRow[]
  models: CustomModelDraft[]
}

export type CustomProviderPayload =
  | { ok: true; payload: CustomProviderInput }
  | { ok: false; field: "id" | "baseUrl" }

export function customProviderPayload(draft: CustomProviderDraft): CustomProviderPayload {
  const id = draft.id.trim()
  const baseUrl = draft.baseUrl.trim()

  if (!id) return { ok: false, field: "id" }

  if (!baseUrl) return { ok: false, field: "baseUrl" }

  const apiKey = draft.apiKey.trim()
  const seen = new Set<string>()
  const models: CustomModelInput[] = []

  for (const model of draft.models) {
    const modelId = model.id.trim()

    if (!modelId || seen.has(modelId)) continue
    seen.add(modelId)

    const contextWindow = positiveInteger(model.contextWindow)
    const maxTokens = positiveInteger(model.maxTokens)
    const cost = costOf(model)
    models.push({
      id: modelId,
      name: model.name.trim() || null,
      input: model.image ? ["text", "image"] : ["text"],
      reasoning: model.reasoning,
      ...(model.samplingParams ? { samplingParams: model.samplingParams } : {}),
      contextWindow: contextWindow ?? null,
      maxTokens: maxTokens ?? null,
      ...(cost !== undefined ? { cost } : {}),
    })
  }

  const headers: Record<string, string> = {}

  for (const row of draft.headers) {
    const key = row.key.trim()

    if (key) headers[key] = row.value.trim()
  }

  return {
    ok: true,
    payload: {
      id,
      name: draft.name.trim() || id,
      baseUrl,
      api: draft.api,
      ...(apiKey ? { apiKey } : {}),
      authHeader: draft.authHeader,
      headers: Object.keys(headers).length ? headers : null,
      compat: draft.thinkingFormat ? { thinkingFormat: draft.thinkingFormat } : null,
      models,
    },
  }
}

function costOf(model: CustomModelDraft): { input: number; output: number } | null | undefined {
  if (!model.costInput.trim() && !model.costOutput.trim()) return null

  const input = nonNegative(model.costInput)
  const output = nonNegative(model.costOutput)
  return input === undefined || output === undefined ? undefined : { input, output }
}

function nonNegative(value: string): number | undefined {
  if (!value.trim()) return 0

  const parsed = Number(value.trim())
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
}

function positiveInteger(value: string): number | undefined {
  const parsed = Number(value.trim())
  return value.trim() && Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

export function parseSamplingParam(value: string): unknown {
  const text = value.trim()

  if (!text) return undefined

  try {
    const parsed: unknown = JSON.parse(text)
    return parsed && typeof parsed === "object" ? undefined : parsed
  } catch {
    return value
  }
}

export type ParamsField =
  | "maxTokens"
  | "contextWindow"
  | "compactionReserveTokens"
  | "compactionKeepRecentTokens"

export type ParamsPatchResult =
  | { ok: true; patch: ModelParamsPatch }
  | { ok: false; fields: ParamsField[] }

export function paramsPatchFrom(form: ModelParamsFormState): ParamsPatchResult {
  const fields: ParamsField[] = []
  const maxTokens = limitValue(form.maxTokens, 1, 1_000_000)
  const contextWindow = limitValue(form.contextWindow, 1_000, 10_000_000)
  const compactionReserveTokens = limitValue(form.compactionReserveTokens, 0, 10_000_000)
  const compactionKeepRecentTokens = limitValue(form.compactionKeepRecentTokens, 0, 10_000_000)
  const samplingParams: Record<string, unknown> = {}

  if (maxTokens === undefined) fields.push("maxTokens")

  if (contextWindow === undefined) fields.push("contextWindow")

  if (compactionReserveTokens === undefined) fields.push("compactionReserveTokens")

  if (compactionKeepRecentTokens === undefined) fields.push("compactionKeepRecentTokens")

  for (const row of form.samplingParams) {
    const key = row.key.trim()

    if (!key) continue

    const value = parseSamplingParam(row.value)

    if (value === undefined) continue
    samplingParams[key] = value
  }

  if (fields.length) return { ok: false, fields }
  return {
    ok: true,
    patch: {
      thinkingLevel: form.thinkingLevel,
      maxTokens: maxTokens ?? null,
      contextWindow: contextWindow ?? null,
      compactionReserveTokens: compactionReserveTokens ?? null,
      compactionKeepRecentTokens: compactionKeepRecentTokens ?? null,
      samplingParams: Object.keys(samplingParams).length ? samplingParams : null,
    },
  }
}

function limitValue(value: string, min: number, max: number): number | null | undefined {
  if (!value.trim()) return null

  const parsed = Number(value.trim())
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : undefined
}
