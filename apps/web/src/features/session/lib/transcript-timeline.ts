import type {
  AssistantTranscriptItem,
  SystemTranscriptItem,
  ToolTranscriptItem,
  TranscriptItem,
  TurnTiming,
  UserTranscriptItem,
} from "@/types/common-type.js"
import type { OptimisticUserMessage } from "@features/session/type.js"
import { userMessageText } from "@features/session/lib/transcript-text.js"

type SystemEvent = SystemTranscriptItem["event"]

export type TimedToolItem = ToolTranscriptItem & { startedAt: number }

export const NO_TOOL_STARTS: ReadonlyMap<string, number> = new Map()

export interface TimelineInput {
  persisted: readonly TranscriptItem[]
  liveOverlay: readonly TranscriptItem[]
  optimisticSends: readonly OptimisticUserMessage[]
  turnPending: boolean
  toolStartedAt: ReadonlyMap<string, number>
}

export function projectTranscriptTimeline(input: TimelineInput): readonly TranscriptItem[] {
  const aligned = withToolStarts(
    mergeLiveTranscript(input.persisted, input.liveOverlay),
    input.toolStartedAt,
  )
  return withPendingAssistant(
    projectClientTranscript(aligned, input.optimisticSends),
    input.turnPending,
  )
}

export function recordToolStartedAt(times: Map<string, number>, item: TranscriptItem): void {
  if (item.role !== "tool") return
  const seen = times.get(item.id)

  if (seen === undefined || item.timestamp < seen) times.set(item.id, item.timestamp)
}

const TRANSCRIPT_IMAGE_PREFIX = "/api/v1/platform/transcript/image?"

function isUrlImageData(value: string): boolean {
  return (
    value.startsWith(TRANSCRIPT_IMAGE_PREFIX) ||
    value.startsWith("http://") ||
    value.startsWith("https://")
  )
}

function sameImageData(a: string, b: string): boolean {
  if (a === b) return true
  return isUrlImageData(a) !== isUrlImageData(b)
}

function sameBlock(
  a: AssistantTranscriptItem["content"][number] | UserTranscriptItem["content"][number],
  b: AssistantTranscriptItem["content"][number] | UserTranscriptItem["content"][number],
): boolean {
  if (a.type !== b.type) return false

  if (a.type === "text" && b.type === "text") return a.text === b.text

  if (a.type === "thinking" && b.type === "thinking")
    return a.thinking === b.thinking && a.redacted === b.redacted

  if (a.type === "toolCall" && b.type === "toolCall")
    return a.toolCallId === b.toolCallId && a.toolName === b.toolName

  if (a.type === "image" && b.type === "image")
    return a.mimeType === b.mimeType && sameImageData(a.data, b.data)

  return false
}

function sameContent(
  a: readonly (
    | AssistantTranscriptItem["content"][number]
    | UserTranscriptItem["content"][number]
  )[],
  b: readonly (
    | AssistantTranscriptItem["content"][number]
    | UserTranscriptItem["content"][number]
  )[],
): boolean {
  return a.length === b.length && a.every((part, index) => sameBlock(part, b[index]!))
}

function sameSystemEvent(a: SystemEvent, b: SystemEvent): boolean {
  if (a.kind !== b.kind) return false

  switch (a.kind) {
    case "model_change": {
      const other = b as typeof a
      return (
        a.model.provider === other.model.provider &&
        a.model.id === other.model.id &&
        a.previous.provider === other.previous.provider &&
        a.previous.id === other.previous.id
      )
    }
    case "thinking_level_change": {
      const other = b as typeof a
      return (
        a.thinkingLevel === other.thinkingLevel &&
        a.previous === other.previous &&
        a.model?.provider === other.model?.provider &&
        a.model?.id === other.model?.id
      )
    }
    case "compaction":
      return (
        a.tokensBefore === (b as typeof a).tokensBefore && a.summary === (b as typeof a).summary
      )
    case "branch_summary":
      return a.summary === (b as typeof a).summary
    case "extension_message":
      return (
        a.customType === (b as typeof a).customType &&
        sameContent(a.content, (b as typeof a).content)
      )
    case "compaction_failed":
      return a.errorMessage === (b as typeof a).errorMessage
    case "extension_notice":
      return a.level === (b as typeof a).level && a.message === (b as typeof a).message
    default:
      return false
  }
}

function coveredCount(
  persisted: readonly TranscriptItem[],
  live: readonly TranscriptItem[],
  overlay: ReadonlyMap<string, TranscriptItem>,
): number {
  if (persisted.length === 0 || live.length === 0) return 0
  const tail: TranscriptItem[] = []

  for (const item of persisted) {
    const mergedItem = overlay.get(item.id) ?? item

    if (mergedItem.role !== "system") tail.push(mergedItem)
  }

  const head: TranscriptItem[] = []

  for (const item of live) {
    if (item.role !== "system") head.push(item)
  }

  const limit = Math.min(tail.length, head.length)
  let covered = 0

  for (let count = limit; count >= 1; count -= 1) {
    const offset = tail.length - count
    let matched = true

    for (let i = 0; i < count; i += 1) {
      if (!sameTranscriptItem(tail[offset + i]!, head[i]!)) {
        matched = false
        break
      }
    }

    if (matched) {
      covered = count
      break
    }
  }

  const lastCovered = head[covered - 1]
  return lastCovered ? live.indexOf(lastCovered) + 1 : 0
}

export function liveCoveredCount(
  persisted: readonly TranscriptItem[],
  live: readonly TranscriptItem[],
): number {
  if (persisted.length === 0 || live.length === 0) return 0
  return coveredCount(persisted, live, new Map(live.map((item) => [item.id, item])))
}

function mergeLiveTranscript(
  persisted: readonly TranscriptItem[],
  live: readonly TranscriptItem[],
): TranscriptItem[] {
  if (live.length === 0) return persisted as TranscriptItem[]

  if (persisted.length === 0) return [...live]

  const overlay = new Map(live.map((item) => [item.id, item]))
  const persistedIds = new Set<string>()
  const merged = persisted.map((item) => {
    persistedIds.add(item.id)
    return overlay.get(item.id) ?? item
  })
  const start = coveredCount(persisted, live, overlay)
  const lastNonSystem = merged.findLastIndex((item) => item.role !== "system")
  const trailingSystem = merged.slice(lastNonSystem + 1).filter((item) => item.role === "system")
  const additions: TranscriptItem[] = []

  for (const item of live.slice(start)) {
    if (persistedIds.has(item.id)) continue

    if (item.role === "system") {
      const matchIndex = trailingSystem.findIndex((known) => sameTranscriptItem(known, item))

      if (matchIndex >= 0) {
        trailingSystem.splice(matchIndex, 1)
        continue
      }
    }

    additions.push(item)
  }

  return merged.concat(additions)
}

function sameTranscriptItem(a: TranscriptItem, b: TranscriptItem): boolean {
  if (a.id === b.id) return true

  if (a.role === "tool" && b.role === "tool") return a.toolCallId === b.toolCallId

  if (a.role === "task" || b.role === "task")
    return a.role === "task" && b.role === "task" && a.task.id === b.task.id

  if (a.role === "system" || b.role === "system")
    return a.role === "system" && b.role === "system" && sameSystemEvent(a.event, b.event)

  if (a.role !== b.role) return false

  if (!Array.isArray(a.content) || !Array.isArray(b.content)) return a.content === b.content
  return sameContent(a.content, b.content)
}

function withToolStarts(
  items: readonly TranscriptItem[],
  times: ReadonlyMap<string, number>,
): readonly TranscriptItem[] {
  if (times.size === 0) return items
  return items.map((item) => {
    if (item.role !== "tool") return item
    const startedAt = times.get(item.id)
    return startedAt === undefined ? item : ({ ...item, startedAt } as TimedToolItem)
  })
}

function userText(item: TranscriptItem): string {
  return item.role === "user" ? userMessageText(item) : ""
}

function sendAnchor(
  items: readonly TranscriptItem[],
  send: OptimisticUserMessage,
): { confirmedIndex: number; insertionIndex: number } {
  const known = new Set(send.knownItemIds)
  let insertionIndex = 0

  for (let index = 0; index < items.length; index += 1) {
    if (known.has(items[index]!.id)) insertionIndex = index + 1
  }

  const confirmedIndex = items.findIndex(
    (item, index) =>
      index >= insertionIndex && !known.has(item.id) && userText(item) === userText(send.item),
  )
  return { confirmedIndex, insertionIndex }
}

function projectClientTranscript(
  items: readonly TranscriptItem[],
  sends: readonly OptimisticUserMessage[],
): readonly TranscriptItem[] {
  if (sends.length === 0) return items

  const itemIds = new Set(items.map((item) => item.id))
  const clientIdByServerId: Record<string, string> = {}
  const extras: { insertionIndex: number; item: TranscriptItem }[] = []

  for (const send of sends) {
    if (send.confirmedId) {
      if (itemIds.has(send.confirmedId) && send.confirmedId !== send.item.id)
        clientIdByServerId[send.confirmedId] = send.item.id
      continue
    }

    const { confirmedIndex, insertionIndex } = sendAnchor(items, send)

    if (confirmedIndex >= 0) {
      const serverId = items[confirmedIndex]!.id

      if (serverId !== send.item.id) clientIdByServerId[serverId] = send.item.id
      continue
    }

    extras.push({ insertionIndex, item: send.item })
  }

  const rewritten = Object.keys(clientIdByServerId).length
    ? items.map((item) => {
        const id = clientIdByServerId[item.id]
        return id && id !== item.id ? { ...item, id } : item
      })
    : items

  if (extras.length === 0) return rewritten

  let next = rewritten
  let inserted = 0

  for (const extra of extras) {
    const at = extra.insertionIndex + inserted
    next = [...next.slice(0, at), extra.item, ...next.slice(at)]
    inserted += 1
  }

  return next
}

export function reconcileOptimisticSends(
  persisted: readonly TranscriptItem[],
  sends: OptimisticUserMessage[],
  dropConfirmed: boolean,
): void {
  if (sends.length === 0) return
  const persistedIds = new Set(persisted.map((item) => item.id))

  for (let index = sends.length - 1; index >= 0; index -= 1) {
    const send = sends[index]!

    if (send.confirmedId) {
      if (dropConfirmed || !persistedIds.has(send.confirmedId)) sends.splice(index, 1)
      continue
    }

    const { confirmedIndex } = sendAnchor(persisted, send)

    if (confirmedIndex < 0) continue

    if (dropConfirmed) {
      sends.splice(index, 1)
      continue
    }

    send.confirmedId = persisted[confirmedIndex]!.id
    send.knownItemIds = []

    if (send.item.content.length > 0) send.item = { ...send.item, content: [] }
  }
}

const PENDING_ASSISTANT_ID = "pending-assistant"

function pendingAssistant(timestamp: number): AssistantTranscriptItem {
  return {
    id: PENDING_ASSISTANT_ID,
    role: "assistant",
    content: [],
    model: { provider: "pending", id: "pending" },
    timestamp,
    status: "streaming",
  }
}

function withPendingAssistant(
  items: readonly TranscriptItem[],
  pending: boolean,
): readonly TranscriptItem[] {
  if (!pending) return items
  const last = items.at(-1)

  if (last?.role !== "user") return items
  return [...items, pendingAssistant(last.timestamp)]
}

type HistorySlice = {
  items: readonly TranscriptItem[]
  timings: readonly TurnTiming[]
  hasMore: boolean
}

export function absorbTranscriptPage(loaded: HistorySlice | undefined, page: HistorySlice) {
  const base = loaded?.items.length ? loaded : { items: [], timings: [], hasMore: page.hasMore }
  return {
    items: mergeLiveTranscript(base.items, page.items),
    timings: [
      ...new Map([...base.timings, ...page.timings].map((item) => [item.userId, item])).values(),
    ],
    hasMore: base.hasMore,
  }
}

export function withNotices(
  items: readonly TranscriptItem[],
  notices: readonly SystemTranscriptItem[],
): readonly TranscriptItem[] {
  if (notices.length === 0) return items
  const merged = [...items]

  for (const notice of notices) {
    const at = merged.findIndex((item) => item.timestamp > notice.timestamp)
    merged.splice(at < 0 ? merged.length : at, 0, notice)
  }

  return merged
}
