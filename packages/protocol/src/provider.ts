import type { ThinkingLevel } from "./model.js"

export type ProviderSource =
  | "stored"
  | "runtime"
  | "environment"
  | "fallback"
  | "models_json_key"
  | "models_json_command"

export interface ModelCostView {
  input: number
  output: number
  cacheRead?: number
  cacheWrite?: number
}

export interface ModelCompactionOverride {
  reserveTokens?: number
  keepRecentTokens?: number
}

export interface CompactionDefaultsView {
  reserveTokens: number
  keepRecentTokens: number
}

export interface ProviderModelView {
  id: string
  name: string
  input?: string[]
  reasoning: boolean
  contextWindow: number
  maxTokens: number
  samplingParams?: Record<string, unknown>
  thinkingLevel?: ThinkingLevel
  compactionOverride?: ModelCompactionOverride
  cost?: ModelCostView
  /** 是否在 enabledModels 开放列表内；未配置表示全部开放，空列表表示全部关闭。 */
  enabled: boolean
}

export interface ProviderView {
  id: string
  name: string
  baseUrl?: string
  api?: string
  kind: "builtin" | "custom"
  headers?: Record<string, string>
  authHeader?: boolean
  compat?: { thinkingFormat?: string }
  capabilities: { apiKey: boolean; oauth: boolean; ambient: boolean }
  status: { configured: boolean; source: ProviderSource | null; hint: string | null }
  models: ProviderModelView[]
}

/** pi 设置里的默认模型与思考档位；新会话照它预选，没配就不预选。 */
export interface DefaultModelView {
  provider: string
  id: string
  thinkingLevel?: ThinkingLevel
}

export interface ProviderListResponse {
  providers: ProviderView[]
  defaultModel: DefaultModelView | null
  compactionDefaults?: CompactionDefaultsView
}

export interface ProviderTestResult {
  ok: boolean
  latencyMs?: number
  message?: string
}

export interface ModelParamsPatch {
  thinkingLevel?: ThinkingLevel | null
  maxTokens?: number | null
  contextWindow?: number | null
  samplingParams?: Record<string, unknown> | null
  compactionReserveTokens?: number | null
  compactionKeepRecentTokens?: number | null
}

export interface CustomModelInput {
  id: string
  name?: string | null
  input?: string[]
  reasoning?: boolean
  contextWindow?: number | null
  maxTokens?: number | null
  samplingParams?: Record<string, unknown>
  cost?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number } | null
}

export interface CustomProviderInput {
  id: string
  name: string
  baseUrl?: string
  api: string
  /** 空串或省略表示保留旧值。 */
  apiKey?: string
  headers?: Record<string, string> | null
  authHeader?: boolean
  compat?: { thinkingFormat?: string | null } | null
  models: CustomModelInput[]
}

export interface DefaultModelPatch {
  provider?: string
  modelId?: string
  thinkingLevel?: ThinkingLevel
}

export const KNOWN_MODEL_APIS = [
  "openai-completions",
  "openai-responses",
  "anthropic-messages",
  "google-generative-ai",
  "google-vertex",
  "azure-openai-responses",
  "openai-codex-responses",
  "bedrock-converse-stream",
  "mistral-conversations",
  "pi-messages",
] as const

export interface LoginPrompt {
  id: string
  type: "text" | "secret" | "select" | "manual_code"
  message: string
  placeholder?: string
  options?: Array<{ id: string; label: string; description?: string }>
}

/** 登录事件流（SSE）的一帧；seq 单调递增，断线后按它续传。 */
export type LoginEvent =
  | { type: "info"; message: string; seq: number }
  | { type: "auth_url"; url: string; instructions?: string; seq: number }
  | { type: "device_code"; userCode: string; verificationUri: string; seq: number }
  | { type: "progress"; message: string; seq: number }
  | { type: "prompt"; id: string; prompt: LoginPrompt; seq: number }
  | { type: "done"; seq: number }
  | { type: "error"; message: string; seq: number }
