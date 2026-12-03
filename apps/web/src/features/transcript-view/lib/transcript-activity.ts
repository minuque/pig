import { t } from "@i18n/index.js"
import type { SessionPhase, TranscriptItem } from "@/types/common-type.js"
import type { ThoughtStep, TimelineRow, ToolRow } from "@features/transcript-view/type.js"
import {
  runningToolsLabel,
  type RunningToolsLabel,
} from "@features/transcript-view/lib/tool-run.js"
import { thoughtForLabel } from "@features/transcript-view/lib/transcript-row-label.js"

export type TurnActivity = RunningToolsLabel & { live: boolean }

const THINKING_DONE_WINDOW_MS = 2000

function thinkingLabel(elapsedSeconds: number): string {
  if (elapsedSeconds >= 60) return t("transcript.statusThinkingAlmost")

  if (elapsedSeconds >= 45) return t("transcript.statusThinkingSomeMore")

  if (elapsedSeconds >= 30) return t("transcript.statusThinkingMore")

  if (elapsedSeconds >= 15) return t("transcript.statusThinkingStill")
  return t("transcript.thinking")
}

function lastTurnRows(rows: readonly TimelineRow[]): readonly TimelineRow[] {
  const lastUserIndex = rows.findLastIndex((row) => row.role === "user")
  return lastUserIndex < 0 ? rows : rows.slice(lastUserIndex)
}

export function liveToolRow(rows: readonly TimelineRow[]): ToolRow | undefined {
  const last = rows.at(-1)
  return last?.role === "tools" && last.mode === "live" ? last : undefined
}

function recentFinishedThought(rows: readonly TimelineRow[]): ThoughtStep | undefined {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i]

    if (row?.role !== "tools") continue

    for (let j = row.steps.length - 1; j >= 0; j -= 1) {
      const step = row.steps[j]

      if (step?.type === "thought" && step.endedAt !== undefined) return step
    }
  }

  return undefined
}

export function turnActivity(input: {
  rows: readonly TimelineRow[]
  phase: SessionPhase | undefined
  sending: boolean
  stopping: boolean
  elapsedSeconds: number
  now: number
}): TurnActivity | null {
  if (input.stopping) return { label: t("transcript.statusStopping"), live: true }

  if (input.phase === "idle" || input.phase === undefined) {
    return input.sending ? { label: t("transcript.statusSending"), live: true } : null
  }

  const turnRows = lastTurnRows(input.rows)
  const toolRow = liveToolRow(turnRows)
  const running = toolRow ? runningToolsLabel(toolRow) : null

  if (running) return { live: true, ...running }

  if (input.phase !== "turn") return { label: t("transcript.statusWorking"), live: true }

  const lastStep = toolRow?.steps.at(-1)

  if (lastStep?.type === "thought" && lastStep.streaming)
    return { label: thinkingLabel(input.elapsedSeconds), live: true }

  const finished = recentFinishedThought(turnRows)

  if (finished?.endedAt !== undefined && input.now - finished.endedAt < THINKING_DONE_WINDOW_MS) {
    return { label: thoughtForLabel(finished.endedAt - finished.startedAt), live: false }
  }

  return { label: t("transcript.statusWorking"), live: true }
}

export function turnOutputTokens(
  items: readonly TranscriptItem[],
  turnStartId: string | undefined,
): number | null {
  let fromIndex = turnStartId ? items.findIndex((item) => item.id === turnStartId) : -1

  if (fromIndex < 0) {
    fromIndex = items.findLastIndex((item) => item.role === "user")
  }

  let total: number | null = null

  for (let i = fromIndex + 1; i < items.length; i += 1) {
    const item = items[i]

    if (item?.role === "user") break

    if (item?.role !== "assistant") continue
    const output = item.usage?.output

    if (output === undefined) continue
    total = (total ?? 0) + output
  }

  return total
}

export function formatOutputTokens(tokens: number): string {
  if (!Number.isSafeInteger(tokens) || tokens < 0) return ""
  const units = ["", "k", "M", "B"]
  let unit = tokens >= 1e9 ? 3 : tokens >= 1e6 ? 2 : tokens >= 1e3 ? 1 : 0

  if (!unit) return String(tokens)

  if (unit < 3 && Number((tokens / 1000 ** unit).toFixed(1)) >= 1000) unit += 1
  return `${(tokens / 1000 ** unit).toFixed(1)}${units[unit]}`
}

export function createActivityLabelDisplay(opts: {
  debounceMs?: number
  minHoldMs?: number
  now?: () => number
  setTimeout?: (fn: () => void, ms: number) => unknown
  clearTimeout?: (id: unknown) => void
}): {
  update(label: string, busy: boolean): void
  displayed: () => string
  subscribe(listener: () => void): () => void
  destroy(): void
} {
  const debounceMs = opts.debounceMs ?? 150
  const minHoldMs = opts.minHoldMs ?? 650
  const now = opts.now ?? (() => Date.now())
  const setTimer = opts.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms))
  const clearTimer =
    opts.clearTimeout ?? ((id: unknown) => clearTimeout(id as Parameters<typeof clearTimeout>[0]))
  let displayedLabel = ""
  let stableLabel = ""
  let candidateLabel = ""
  let shownAt = 0
  let debounce: unknown
  let hold: unknown
  let generation = 0
  const listeners = new Set<() => void>()

  function clearTimers() {
    generation += 1

    if (debounce !== undefined) clearTimer(debounce)

    if (hold !== undefined) clearTimer(hold)
    debounce = undefined
    hold = undefined
  }

  function publish(label: string) {
    if (displayedLabel === label) return
    displayedLabel = label
    shownAt = now()

    for (const listener of listeners) listener()
  }

  function settle() {
    if (hold !== undefined) clearTimer(hold)
    hold = undefined

    if (stableLabel === displayedLabel) return
    const remaining = Math.max(0, minHoldMs - (now() - shownAt))

    if (!remaining) {
      publish(stableLabel)
      return
    }

    const expected = generation
    hold = setTimer(() => {
      if (expected !== generation) return
      hold = undefined
      publish(stableLabel)
    }, remaining)
  }

  function queueCandidate() {
    if (debounce !== undefined) clearTimer(debounce)

    if (candidateLabel === stableLabel) {
      debounce = undefined
      return
    }

    const expected = generation
    const candidate = candidateLabel
    debounce = setTimer(() => {
      if (expected !== generation) return
      debounce = undefined
      stableLabel = candidate
      settle()
    }, debounceMs)
  }

  return {
    update(label, busy) {
      if (!busy) {
        clearTimers()
        candidateLabel = label
        stableLabel = label
        publish(label)
        return
      }

      if (label === candidateLabel && label === stableLabel) return
      const first = stableLabel === "" && displayedLabel === ""
      candidateLabel = label

      if (first) {
        stableLabel = label
        publish(label)
        return
      }

      queueCandidate()
    },
    displayed: () => displayedLabel,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    destroy() {
      clearTimers()
      listeners.clear()
    },
  }
}
