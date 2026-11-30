import type { ProviderModelView, ProviderView, ThinkingLevel } from "@/types/common-type.js"

export interface SamplingParamRow {
  key: string
  value: string
}

export interface ModelParamsFormState {
  thinkingLevel: ThinkingLevel | null
  maxTokens: string
  contextWindow: string
  compactionReserveTokens: string
  compactionKeepRecentTokens: string
  samplingParams: SamplingParamRow[]
}

export type ProviderBadge = "connected" | "disconnected" | "authorizing"

export type ProviderSourceText = "app" | "environment" | "modelsJson" | "none"

export type ProviderGroupId = "connected" | "builtin" | "custom"

export interface ProviderGroup {
  id: ProviderGroupId
  providers: ProviderView[]
}

export interface DefaultModelOption {
  key: string
  provider: ProviderView
  model: ProviderModelView
}
