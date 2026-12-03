import type { TranscriptItem, TurnTiming } from "@/types/common-type.js"

export const SESSION_VIEW_CACHE = 8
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

function estimateItemsBytes(list: readonly TranscriptItem[]): number {
  let bytes = 0

  for (const item of list) bytes += estimateItemBytes(item)
  return bytes
}

function estimatePersistedBytes(
  items: readonly TranscriptItem[],
  disk: readonly TranscriptItem[],
): number {
  if (items === disk) return estimateItemsBytes(items)
  const seen = new Set<TranscriptItem>(items)
  let bytes = estimateItemsBytes(items)

  for (const item of disk) {
    if (!seen.has(item)) bytes += estimateItemBytes(item)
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

export function createSessionHistoryCache(
  max = SESSION_VIEW_CACHE,
  onEvict?: (id: string) => void,
) {
  const pages = new Map<
    string,
    { page: SessionHistoryPage; persistedBytes: number; liveBytes: number; bytes: number }
  >()
  const order: string[] = []
  let totalBytes = 0

  function touch(id: string) {
    const at = order.indexOf(id)

    if (at >= 0) order.splice(at, 1)
    order.push(id)
  }

  function evictOldest() {
    const oldest = order.shift()

    if (!oldest) return false
    const entry = pages.get(oldest)

    if (entry) totalBytes -= entry.bytes
    pages.delete(oldest)
    onEvict?.(oldest)
    return true
  }

  function evict() {
    while (order.length > 1 && (order.length > max || totalBytes > MAX_HISTORY_CACHE_BYTES)) {
      if (!evictOldest()) break
    }

    while (order.length > max) {
      if (!evictOldest()) break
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
    const persistedBytes =
      !prevEntry || "items" in patch || "disk" in patch
        ? estimatePersistedBytes(next.items, next.disk)
        : prevEntry.persistedBytes
    const liveBytes =
      !prevEntry || "heldLive" in patch ? estimateItemsBytes(next.heldLive) : prevEntry.liveBytes
    const nextBytes = 256 + persistedBytes + liveBytes

    if (prevEntry) totalBytes -= prevEntry.bytes
    pages.set(id, { page: next, persistedBytes, liveBytes, bytes: nextBytes })
    totalBytes += nextBytes
    touch(id)
    evict()
  }

  return { peek, isReady, isFresh, write, touch }
}
