import { estimateDiagramHeight } from "@features/transcript-view/lib/mermaid-runtime.js"
import type { TimelineTurn } from "@features/transcript-view/type.js"

export const EAGER_TURNS = 3
const MAX_SESSIONS = 10
const bySession = new Map<string, Map<string, number>>()

export function eagerStartIndex(turns: readonly TimelineTurn[], budgetPx = 1200): number {
  if (turns.length === 0) return 0
  let index = turns.length - 1
  let total = estimateTurnHeight(turns[index]!)

  while (index > 0 && turns.length - index < EAGER_TURNS && total < budgetPx) {
    index -= 1
    total += estimateTurnHeight(turns[index]!)
  }

  return index
}

export function estimateTurnHeight(turn: TimelineTurn): number {
  let total = Math.max(0, turn.rows.length - 1) * 20

  for (const row of turn.rows) {
    if (row.role === "user") {
      const lines = Math.min(12, Math.max(1, row.text.split("\n").length))
      total += 44 + lines * 24 + (row.images.length ? 96 : 0)
    } else if (row.role === "tools") {
      total += 24
    } else if (row.role === "assistant") {
      const blocks = row.text.trim() ? row.text.trim().split(/\n{2,}/) : []
      let body = 0

      for (const block of blocks) {
        if (/^```mermaid\b/i.test(block)) {
          const rawLines = block.split("\n")
          const end = rawLines.at(-1)?.trim().startsWith("```") ? -1 : rawLines.length
          body += estimateDiagramHeight(rawLines.slice(1, end).join("\n")) + 14
        } else if (block.startsWith("```")) {
          const rawLines = block.split("\n")
          const closing = rawLines.at(-1)?.trim().startsWith("```") ? 2 : 1
          const codeLines = Math.max(1, rawLines.length - closing)
          body += 64 + Math.min(20, codeLines) * 20
        } else if (/^\|.+\|\n\|[\s:|-]+\|/m.test(block)) {
          const dataRows = Math.max(1, block.split("\n").length - 2)
          body += 56 + Math.min(12, dataRows) * 40
        } else {
          body += Math.max(1, Math.ceil(block.length / 44)) * 24 + 14
        }
      }

      total += Math.max(32, body) + (row.showTimestamp ? 32 : 0)
    } else {
      total += 40
    }
  }

  return Math.max(120, Math.round(total))
}

export function turnHeightsOf(sessionId: string): Map<string, number> {
  const known = bySession.get(sessionId)
  bySession.delete(sessionId)
  const heights = known ?? new Map<string, number>()
  bySession.set(sessionId, heights)

  for (const key of bySession.keys()) {
    if (bySession.size <= MAX_SESSIONS) break
    bySession.delete(key)
  }

  return heights
}
