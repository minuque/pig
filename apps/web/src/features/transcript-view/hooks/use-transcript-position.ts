import { shallowRef, watch } from "vue"

export interface TranscriptAnchor {
  turnId: string
  offsetTop: number
}

export interface TranscriptPositionStore {
  memory: Map<string, number>
  anchors: Map<string, TranscriptAnchor>
}

export interface TranscriptPositionOptions {
  sessionId: () => string
  ready: () => boolean
  readScrollTop: () => number | undefined
  readAnchor?: () => TranscriptAnchor | undefined
  restore: (top: number) => void
  restoreAnchor?: (anchor: TranscriptAnchor) => boolean
  pinLatest: () => void
  skipAutoPosition?: () => boolean
  onSessionChange?: () => void
  store?: TranscriptPositionStore
}

export function useTranscriptPosition(options: TranscriptPositionOptions) {
  const memory = options.store?.memory ?? new Map<string, number>()
  const anchors = options.store?.anchors ?? new Map<string, TranscriptAnchor>()
  const pendingSession = shallowRef<string | undefined>(options.sessionId() || undefined)

  watch(
    options.sessionId,
    (id, prev) => {
      if (prev === id) return

      if (prev && pendingSession.value !== prev) {
        const top = options.readScrollTop()

        if (top !== undefined) memory.set(prev, top)
        const anchor = options.readAnchor?.()

        if (anchor) anchors.set(prev, anchor)
        else anchors.delete(prev)
      }

      if (prev) options.onSessionChange?.()
      pendingSession.value = id || undefined
    },
    { flush: "pre" },
  )

  function applyIfReady() {
    const target = pendingSession.value

    if (!target || target !== options.sessionId() || !options.ready()) return
    pendingSession.value = undefined

    if (options.skipAutoPosition?.()) return
    const savedAnchor = anchors.get(target)

    if (savedAnchor && options.restoreAnchor?.(savedAnchor)) return
    const saved = memory.get(target)

    if (saved !== undefined) options.restore(saved)
    else options.pinLatest()
  }

  watch([pendingSession, options.ready], applyIfReady, { flush: "post", immediate: true })
}
