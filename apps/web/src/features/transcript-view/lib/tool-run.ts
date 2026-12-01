import { t } from "@i18n/index.js"
import type { ToolCallView, ToolRow } from "@features/transcript-view/type.js"
import {
  toolCallDetail,
  toolCommand,
  toolPath,
  transcriptImageSrc,
} from "@features/transcript-view/lib/transcript-format.js"
import { pathBasename, toolGroupKey } from "@features/transcript-view/lib/tool-summary.js"
import {
  toolRowFailCount,
  toolRowLabelParts,
  toolRowLineChange,
} from "@features/transcript-view/lib/transcript-row-label.js"

export type ToolCallVariant = "command" | "read" | "edit" | "search" | "tool"

const VERB_KEYS = {
  command: "transcript.verbRun",
  read: "transcript.verbRead",
  edit: "transcript.verbEdit",
  search: "transcript.verbSearch",
} as const
const LIVE_VERB_KEYS = {
  command: "transcript.verbRunLive",
  read: "transcript.verbReadLive",
  edit: "transcript.verbEditLive",
  search: "transcript.verbSearchLive",
} as const

export function toolCalls(row: ToolRow): ToolCallView[] {
  return row.steps.flatMap((step) => (step.type === "tools" ? step.items : []))
}

export function toolCallVariant(call: ToolCallView): ToolCallVariant {
  const key = toolGroupKey(call.toolName)

  if (key === "command") return "command"

  if (key === "read") return "read"

  if (key === "edit" || key === "write") return "edit"

  if (key === "search") return "search"
  return "tool"
}

export function toolCallVerb(call: ToolCallView): string {
  const variant = toolCallVariant(call)

  if (variant === "tool") return call.toolName
  return t(VERB_KEYS[variant])
}

export function toolCallLiveVerb(call: ToolCallView): string {
  const variant = toolCallVariant(call)

  if (variant === "tool") return call.toolName
  return t(LIVE_VERB_KEYS[variant])
}

function firstLine(text: string): string {
  const at = text.indexOf("\n")
  return at === -1 ? text : text.slice(0, at)
}

export type ToolCallTarget = { text: string; path?: string }

export function toolCallTarget(call: ToolCallView): ToolCallTarget {
  const variant = toolCallVariant(call)

  if (variant === "command") return { text: firstLine(toolCommand(call.input)) }

  const path = toolPath(call.input)

  if (path && (variant === "read" || variant === "edit")) return { text: pathBasename(path), path }

  const detail = toolCallDetail(call.toolName, call.input) || (path ? pathBasename(path) : "")
  return { text: detail || call.toolName }
}

export function toolRunSummary(row: ToolRow) {
  return {
    parts: toolRowLabelParts(row),
    failCount: toolRowFailCount(row),
    lineChange: toolRowLineChange(row),
  }
}

const COUNT_NOUN_KEYS = {
  command: "transcript.countCommand",
  read: "transcript.countFile",
  edit: "transcript.countFile",
  search: "transcript.countSearch",
  tool: "transcript.countTool",
} as const

export type RunningToolsLabel = { label: string; count?: { value: number; noun: string } }

export function runningToolsLabel(row: ToolRow): RunningToolsLabel | null {
  if (row.mode !== "live") return null

  const running = toolCalls(row).filter((call) => call.running)
  const last = running.at(-1)

  if (!last) return null

  if (running.length === 1) {
    const target = toolCallTarget(last)
    return { label: [toolCallLiveVerb(last), target.text].filter(Boolean).join(" ") }
  }

  const variants = new Set(running.map(toolCallVariant))
  const variant = variants.size === 1 ? toolCallVariant(last) : "tool"
  const value = running.length
  return {
    label: variant === "tool" ? t("transcript.statusRunning") : t(LIVE_VERB_KEYS[variant]),
    count: { value, noun: t(COUNT_NOUN_KEYS[variant], value) },
  }
}

export function toolCallImages(call: ToolCallView): { src: string; title: string }[] {
  const title = toolCallTarget(call).text || t("transcript.image")
  return call.outputImages.map((image) => ({
    src: transcriptImageSrc(image.data, image.mimeType),
    title,
  }))
}

export function toolRunImages(row: ToolRow): { src: string; title: string }[] {
  return toolCalls(row).flatMap(toolCallImages)
}
