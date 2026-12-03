import { t } from "@i18n/index.js"
import { formatElapsed } from "@utils/time.js"
import type { ThoughtStep, ToolGroupKey, ToolRow } from "@features/transcript-view/type.js"
import { itemLineChange } from "@features/transcript-view/lib/tool-summary.js"

export function thoughtStepLabel(step: ThoughtStep, completedAt = step.endedAt): string {
  if (step.streaming) return t("transcript.thinking")

  return thoughtForLabel((completedAt ?? step.startedAt) - step.startedAt)
}

export function thoughtForLabel(elapsedMs: number): string {
  return t("transcript.thoughtFor", {
    duration: formatElapsed(Math.max(1000, elapsedMs), { showMs: false }),
  })
}

const TOOL_ROW_ORDER = ["command", "edit", "write", "read", "search", "tool"] as const
const TOOL_ROW_LABEL: Record<ToolGroupKey, (count: number) => string> = {
  read: (n) => t("transcript.labelRead", n),
  write: (n) => t("transcript.labelWrite", n),
  edit: (n) => t("transcript.labelEdit", n),
  command: (n) => t("transcript.labelCommand", n),
  search: (n) => t("transcript.labelSearch", n),
  tool: (n) => t("transcript.labelTool", n),
}

export type ToolRowLabelPart =
  | { kind: "text"; text: string }
  | { kind: "count"; prefix: string; count: number; suffix: string }

function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function capitalizeParts(parts: ToolRowLabelPart[]): ToolRowLabelPart[] {
  const first = parts[0]

  if (!first) return parts

  const capitalized: ToolRowLabelPart =
    first.kind === "text"
      ? { kind: "text", text: capitalizeFirst(first.text) }
      : {
          kind: "count",
          prefix: capitalizeFirst(first.prefix),
          count: first.count,
          suffix: first.suffix,
        }
  return [capitalized, ...parts.slice(1)]
}

export function toolRowLabelParts(row: ToolRow): ToolRowLabelPart[] {
  const counts = new Map<ToolGroupKey, number>()

  for (const step of row.steps) {
    if (step.type === "thought") continue
    const key = step.key === "write" ? "edit" : step.key
    counts.set(key, (counts.get(key) ?? 0) + step.items.length)
  }

  const parts: ToolRowLabelPart[] = []

  for (const key of TOOL_ROW_ORDER) {
    const count = counts.get(key)

    if (!count) continue

    if (key === "write") continue

    if (key === "edit")
      parts.push({
        kind: "count",
        prefix: t("transcript.partEditPrefix"),
        count,
        suffix: t("transcript.partWriteSuffix", count),
      })
    else parts.push({ kind: "text", text: TOOL_ROW_LABEL[key](count) })
  }

  if (row.aborted)
    return capitalizeParts([{ kind: "text", text: t("transcript.labelStopped") }, ...parts])

  if (parts.length) return capitalizeParts(parts)
  return capitalizeParts([
    {
      kind: "text",
      text: row.mode === "live" ? t("transcript.labelRunning") : t("transcript.labelRunningDone"),
    },
  ])
}

export function toolRowFailCount(row: ToolRow): number {
  let count = 0

  for (const step of row.steps) {
    if (step.type !== "tools") continue

    for (const item of step.items) if (item.isError) count += 1
  }

  return count
}

export function toolRowLineChange(row: ToolRow): { added: number; removed: number } {
  let added = 0
  let removed = 0

  for (const step of row.steps) {
    if (step.type !== "tools") continue

    for (const item of step.items) {
      if (item.isError) continue
      const change = itemLineChange(item.toolName, item.input)
      added += change.added
      removed += change.removed
    }
  }

  return { added, removed }
}
