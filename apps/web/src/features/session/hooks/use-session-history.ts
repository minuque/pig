import { computed, shallowReactive, shallowRef, type ShallowRef } from "vue"
import type { TranscriptItem, TurnTiming } from "@/types/common-type.js"
import { errorMessage } from "@client/http.js"
import { sessionTranscript } from "@client/platform.js"
import {
  absorbTranscriptPage,
  NO_TOOL_STARTS,
  projectTranscriptTimeline,
  type TimelineInput,
} from "@features/session/lib/transcript-timeline.js"

const SESSION_VIEW_CACHE = 8
const MAX_HISTORY_CACHE_BYTES = 16 * 1024 * 1024

type SessionHistoryPage = {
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

function emptyHistoryPage(): SessionHistoryPage {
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

function createSessionHistoryCache(max = SESSION_VIEW_CACHE, onEvict?: (id: string) => void) {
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

export type HistoryStore = ReturnType<typeof createHistoryStore>

export function createHistoryStore() {
  const version = shallowRef(0)
  const versions = new Map<string, ShallowRef<number>>()
  const activeOwners = new Map<symbol, string>()
  const cache = createSessionHistoryCache(SESSION_VIEW_CACHE, (evictedId) => {
    for (const activeId of activeOwners.values()) {
      if (activeId === evictedId) return
    }

    versions.delete(evictedId)
  })
  const requestById = new Map<string, number>()
  const inflight = new Map<string, Promise<void>>()
  const errors = shallowReactive(new Map<string, string>())

  function sessionVersion(id: string): ShallowRef<number> {
    let ref = versions.get(id)

    if (!ref) {
      ref = shallowRef(0)
      versions.set(id, ref)
    }

    return ref
  }

  function bump() {
    version.value += 1
  }

  function bumpSession(id: string) {
    sessionVersion(id).value += 1
  }

  function show(owner: symbol, id: string | undefined) {
    if (id) {
      activeOwners.set(owner, id)
      cache.touch(id)
    } else {
      activeOwners.delete(owner)
    }
  }

  function overlayLive(id: string, live: readonly TranscriptItem[]) {
    if (live.length === 0) return
    cache.write(id, { heldLive: [...live] })
    bumpSession(id)
  }

  function releaseLive(id: string) {
    const page = cache.peek(id)

    if (!page?.heldLive.length) return
    cache.write(id, { heldLive: [], stale: true })
    bumpSession(id)
    bump()
  }

  function clearLive(id: string) {
    const page = cache.peek(id)

    if (!page?.heldLive.length) return
    cache.write(id, { heldLive: [] })
    bumpSession(id)
  }

  function loadHistory(id: string, options?: { force?: boolean }) {
    if (!options?.force && cache.isFresh(id)) return inflight.get(id) ?? Promise.resolve()
    const pending = inflight.get(id)

    if (pending && !options?.force) return pending

    const run = (async () => {
      const request = (requestById.get(id) ?? 0) + 1
      requestById.set(id, request)
      errors.delete(id)

      try {
        const cached = cache.peek(id)
        const known = cached?.ready ? cached.version : undefined
        const disk = cached?.disk ?? []
        const last = disk.at(-1)
        const after = last ? `${disk.length}:${last.id}` : undefined
        const result = await sessionTranscript(id, { known, after })

        if (requestById.get(id) !== request) return

        if ("unchanged" in result) {
          cache.write(id, { stale: false })
          return
        }

        const { timings, hasMore, version: fileVersion, externalTurn } = result
        const items = "append" in result ? [...disk, ...result.append] : result.items
        const absorbed = absorbTranscriptPage(cache.peek(id), { items, timings, hasMore })
        cache.write(id, {
          ...absorbed,
          disk: items,
          version: fileVersion,
          externalTurn,
          ready: true,
          stale: false,
          failed: false,
        })
        bumpSession(id)
        bump()
      } catch (error) {
        if (requestById.get(id) !== request) return

        if (!cache.isReady(id)) {
          cache.write(id, { failed: true })
          bumpSession(id)
          bump()
        } else errors.set(id, errorMessage(error))
      }
    })()

    inflight.set(id, run)
    void run.finally(() => {
      if (inflight.get(id) === run) inflight.delete(id)
    })
    return run
  }

  function refreshHistory(id: string) {
    return inflight.get(id) ?? loadHistory(id, { force: true })
  }

  function timelineSource(
    id: string | undefined,
  ): Pick<TimelineInput, "persisted" | "liveOverlay"> {
    if (id) void sessionVersion(id).value
    else void version.value
    const page = id ? cache.peek(id) : undefined
    return { persisted: page?.items ?? [], liveOverlay: page?.heldLive ?? [] }
  }

  function transcriptFor(id: string): readonly TranscriptItem[] {
    return projectTranscriptTimeline({
      ...timelineSource(id),
      optimisticSends: [],
      turnPending: false,
      toolStartedAt: NO_TOOL_STARTS,
    })
  }

  return {
    version,
    versionOf: sessionVersion,
    show,
    overlayLive,
    releaseLive,
    clearLive,
    timelineSource,
    transcriptFor,
    isFresh: (id: string) => cache.isFresh(id),
    isReady: (id: string) => cache.isReady(id),
    isFailed: (id: string) => {
      void sessionVersion(id).value
      return cache.peek(id)?.failed === true && !cache.isReady(id)
    },
    externalTurnFor: (id: string) => {
      void sessionVersion(id).value
      return cache.peek(id)?.externalTurn ?? false
    },
    timingsFor: (id: string) => cache.peek(id)?.timings ?? [],
    errorFor: (id: string) => errors.get(id),
    loadHistory,
    refreshHistory,
  }
}

export function useHistoryView(store: HistoryStore) {
  const owner = Symbol("history-view")
  const activeId = shallowRef<string>()
  const { transcriptFor } = store

  function setActive(id: string | undefined) {
    activeId.value = id
    store.show(owner, id)
  }

  const liveTranscript = computed(() => {
    const id = activeId.value
    return id ? transcriptFor(id) : []
  })
  const historyReadyId = computed(() => {
    const id = activeId.value

    if (!id) return undefined
    void store.versionOf(id).value
    return store.isReady(id) ? id : undefined
  })
  const historyFailedId = computed(() => {
    const id = activeId.value
    return id && store.isFailed(id) ? id : undefined
  })
  const turnTimings = computed(() => {
    const id = activeId.value

    if (!id) return []
    void store.versionOf(id).value
    return store.isReady(id) ? store.timingsFor(id) : []
  })
  const externalTurn = computed(() => {
    const id = activeId.value
    return id ? store.externalTurnFor(id) : false
  })
  return {
    activeId,
    liveTranscript,
    historyReadyId,
    historyFailedId,
    turnTimings,
    externalTurn,
    setActive,
    overlayLive: store.overlayLive,
    releaseLive: store.releaseLive,
    clearLive: store.clearLive,
    timelineSource: store.timelineSource,
    transcriptFor,
    errorFor: store.errorFor,
    isFresh: store.isFresh,
    loadHistory: store.loadHistory,
    refreshHistory: store.refreshHistory,
  }
}
