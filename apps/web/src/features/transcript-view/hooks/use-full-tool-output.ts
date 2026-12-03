import { inject, shallowRef, watch, type InjectionKey, type Ref } from "vue"
import type { ToolTranscriptItem } from "@/types/common-type.js"
import { transcriptItem } from "@client/platform.js"
import { transcriptText } from "@features/session/lib/transcript-text.js"
import { transcriptImages } from "@features/transcript-view/lib/transcript-format.js"
import type { ToolCallView } from "@features/transcript-view/type.js"

export const TRANSCRIPT_SESSION_ID: InjectionKey<Ref<string>> = Symbol("transcript-session-id")

const FULL_CACHE_MAX = 64
const fullCache = new Map<string, ToolTranscriptItem>()
const inflight = new Map<string, Promise<ToolTranscriptItem | undefined>>()

function fullKey(sessionId: string, callId: string): string {
  return `${sessionId}\0${callId}`
}

function storeFullItem(key: string, item: ToolTranscriptItem): void {
  fullCache.delete(key)
  fullCache.set(key, item)

  while (fullCache.size > FULL_CACHE_MAX) {
    const oldest = fullCache.keys().next().value

    if (oldest === undefined) break
    fullCache.delete(oldest)
  }
}

function fetchFullItem(sessionId: string, callId: string): Promise<ToolTranscriptItem | undefined> {
  const key = fullKey(sessionId, callId)
  const hit = fullCache.get(key)

  if (hit) {
    fullCache.delete(key)
    fullCache.set(key, hit)
    return Promise.resolve(hit)
  }

  const pending = inflight.get(key)

  if (pending) return pending
  const work = transcriptItem(sessionId, callId)
    .then((item) => {
      if (item && item.role === "tool") {
        storeFullItem(key, item)
        return item
      }

      return undefined
    })
    .catch(() => undefined)
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, work)
  return work
}

export function prefetchFullToolOutput(sessionId: string | undefined, callId: string): void {
  if (!sessionId || !callId) return
  void fetchFullItem(sessionId, callId)
}

function applyFullItem(current: ToolCallView, item: ToolTranscriptItem): ToolCallView {
  return {
    ...current,
    input: item.input,
    outputText: transcriptText(item),
    outputImages: transcriptImages(item),
    ...(item.details === undefined ? {} : { details: item.details }),
    truncated: false,
  }
}

export function useFullToolOutput(call: () => ToolCallView, open: () => boolean) {
  const sessionId = inject(TRANSCRIPT_SESSION_ID, undefined)
  const full = shallowRef<ToolCallView>()
  let requestSeq = 0

  watch(
    [open, () => call().id, () => call().truncated === true],
    async ([isOpen, callId, truncated]) => {
      if (!isOpen) {
        requestSeq += 1
        full.value = undefined
        return
      }

      const id = sessionId?.value

      if (!truncated || !id || full.value?.id === callId) return
      const cached = fullCache.get(fullKey(id, callId))

      if (cached) {
        fullCache.delete(fullKey(id, callId))
        fullCache.set(fullKey(id, callId), cached)
        full.value = applyFullItem(call(), cached)
        return
      }

      const seq = ++requestSeq
      const item = await fetchFullItem(id, callId)

      if (seq !== requestSeq || !open() || call().id !== callId || !item) return
      full.value = applyFullItem(call(), item)
    },
    { immediate: true },
  )
  return () => full.value ?? call()
}
