import type { TranscriptItem, TurnTiming } from "@/types/common-type.js"

export const SESSION_VIEW_CACHE = 4
const MAX_HISTORY_CACHE_BYTES = 16 * 1024 * 1024

export type SessionHistoryPage = {
  items: TranscriptItem[]
  disk: TranscriptItem[]
  timings: TurnTiming[]
  hasMore: boolean
  version?: string | undefined
  externalTurn: boolean
  heldLive: TranscriptItem[]
  ready: boolean
  stale: boolean
  failed: boolean
}

function estimateItemBytes(item: TranscriptItem): number {
  if (!item || item.role === "task") return 512

  if (item.role === "system") return 256

  if (!("content" in item) || !Array.isArray(item.content)) return 128
  let chars = 64

  for (const part of item.content) {
    if (part.type === "text") chars += part.text.length
    else if (part.type === "thinking") chars += part.thinking.length
    else if (part.type === "image") chars += part.data.length
    else if (part.type === "toolCall" && typeof part.input === "string") chars += part.input.length
    else if (part.type === "toolCall") chars += 256
  }

  return chars * 2
}

function estimatePageBytes(page: SessionHistoryPage): number {
  const seen = new Set<TranscriptItem>()
  let bytes = 256

  for (const list of [page.items, page.disk, page.heldLive]) {
    for (const item of list) {
      if (seen.has(item)) continue
      seen.add(item)
      bytes += estimateItemBytes(item)
    }
  }

  return bytes
}

export function emptyHistoryPage(): SessionHistoryPage {
  return {
    items: [],
    disk: [],
    timings: [],
    hasMore: false,
    externalTurn: false,
    heldLive: [],
    ready: false,
    stale: false,
    failed: false,
  }
}

export function createSessionHistoryCache(max = SESSION_VIEW_CACHE) {
  const pages = new Map<string, { page: SessionHistoryPage; bytes: number }>()
  const order: string[] = []
  let totalBytes = 0

  function touch(id: string) {
    const at = order.indexOf(id)

    if (at >= 0) order.splice(at, 1)
    order.push(id)
  }

  function evict() {
    while (order.length > 1 && (order.length > max || totalBytes > MAX_HISTORY_CACHE_BYTES)) {
      const oldest = order.shift()

      if (!oldest) break
      const entry = pages.get(oldest)

      if (entry) totalBytes -= entry.bytes
      pages.delete(oldest)
    }

    while (order.length > max) {
      const oldest = order.shift()

      if (!oldest) break
      const entry = pages.get(oldest)

      if (entry) totalBytes -= entry.bytes
      pages.delete(oldest)
    }
  }

  function peek(id: string): SessionHistoryPage | undefined {
    return pages.get(id)?.page
  }

  function isReady(id: string) {
    return pages.get(id)?.page.ready === true
  }

  function isFresh(id: string) {
    const page = pages.get(id)?.page
    return page?.ready === true && !page.stale
  }

  function write(id: string, patch: Partial<SessionHistoryPage>) {
    const prevEntry = pages.get(id)
    const prev = prevEntry?.page ?? emptyHistoryPage()
    const next = { ...prev, ...patch }
    const nextBytes = estimatePageBytes(next)

    if (prevEntry) totalBytes -= prevEntry.bytes
    pages.set(id, { page: next, bytes: nextBytes })
    totalBytes += nextBytes
    touch(id)
    evict()
  }

  return { peek, isReady, isFresh, write, touch }
}
