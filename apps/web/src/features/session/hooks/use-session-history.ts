import { computed, shallowReactive, shallowRef, type ShallowRef } from "vue"
import type { TranscriptItem } from "@/types/common-type.js"
import { errorMessage } from "@client/http.js"
import { sessionTranscript } from "@client/platform.js"
import {
  absorbTranscriptPage,
  NO_TOOL_STARTS,
  projectTranscriptTimeline,
  type TimelineInput,
} from "@features/session/lib/transcript-timeline.js"
import {
  createSessionHistoryCache,
  SESSION_VIEW_CACHE,
} from "@features/session/lib/session-history-cache.js"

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
