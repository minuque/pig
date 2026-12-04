import type { ContextUsageTokens } from "@/types/common-type.js"

export interface ContextUsageSegment {
  id:
    | "systemPrompt"
    | "memory"
    | "skills"
    | "tools"
    | "mcpTools"
    | "toolResults"
    | "conversation"
    | "other"
    | "idle"
  label: string
  tokens: number
  color: string
  previewable: boolean
}

export interface ContextUsageSessionTokens extends ContextUsageTokens {}

export interface ContextUsage {
  used: number
  window: number
  percent: number
  mcpToolCount: number
  tokens?: ContextUsageSessionTokens | undefined
  segments: ContextUsageSegment[]
}
