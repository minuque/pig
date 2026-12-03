import { describe, expect, it } from "vitest"
import type { ContextUsageEstimate, ContextUsageTokens } from "@pig/protocol"
import { projectContextUsage } from "@features/session/lib/context-usage.js"

function estimate(tokens?: ContextUsageTokens): ContextUsageEstimate {
  return {
    used: 300,
    window: 1000,
    mcpToolCount: 0,
    ...(tokens ? { tokens } : {}),
    segments: {
      systemPrompt: 120,
      memory: 0,
      skills: 0,
      tools: 40,
      mcpTools: 0,
      toolResults: 0,
      conversation: 140,
      other: 0,
      idle: 700,
    },
  }
}

describe("projectContextUsage", () => {
  it("累计用量原样带上输入、输出、缓存读写与费用", () => {
    const usage = projectContextUsage(
      estimate({ input: 250, output: 30, cacheRead: 750, cacheWrite: 0, total: 1030, cost: 0.5 }),
    )

    expect(usage?.tokens).toEqual({
      input: 250,
      output: 30,
      cacheRead: 750,
      cacheWrite: 0,
      total: 1030,
      cost: 0.5,
    })
    expect(usage?.percent).toBe(30)
  })

  it("没有会话统计时不给累计用量", () => {
    expect(projectContextUsage(estimate())?.tokens).toBeUndefined()

    const empty = projectContextUsage(
      estimate({ input: 0, output: 12, cacheRead: 0, cacheWrite: 0, total: 12, cost: 0 }),
    )

    expect(empty?.tokens?.output).toBe(12)
  })
})
