import { finiteTokens } from "@features/session/lib/context-usage.js"
import type { ContextUsage } from "@/types/context-usage-type.js"

export function formatTokenCount(tokens: number): string {
  const abs = finiteTokens(tokens)

  if (abs < 1000) return String(Math.round(abs))
  const kilo = abs / 1000

  if (abs < 100_000) return `${kilo.toFixed(1)}K`

  if (abs < 999_500) return `${Math.round(kilo)}K`
  return `${Number((abs / 1_000_000).toFixed(2))}M`
}

export function formatCost(usd: number): string {
  const value = finiteTokens(usd)

  if (value === 0) return "--"
  return value < 0.01 ? "<$0.01" : `$${value.toFixed(2)}`
}

export function segmentShare(tokens: number, window: number): number {
  if (window <= 0 || !(tokens > 0)) return 0
  return Math.min(100, (tokens / window) * 100)
}

export function contextSeverity(percent: number): "warning" | "critical" | undefined {
  return percent >= 90 ? "critical" : percent >= 75 ? "warning" : undefined
}

export function contextUsageSummary(usage: ContextUsage): string {
  return `${formatTokenCount(usage.used)} / ${formatTokenCount(usage.window)} tokens`
}
