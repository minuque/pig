import { inject, shallowRef, watch, type InjectionKey, type Ref } from "vue"
import { transcriptItem } from "@client/platform.js"
import { transcriptText } from "@features/session/lib/transcript-text.js"
import { transcriptImages } from "@features/transcript-view/lib/transcript-format.js"
import type { ToolCallView } from "@features/transcript-view/type.js"

export const TRANSCRIPT_SESSION_ID: InjectionKey<Ref<string>> = Symbol("transcript-session-id")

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
      const seq = ++requestSeq
      const item = await transcriptItem(id, callId).catch(() => undefined)

      if (seq !== requestSeq || !open() || call().id !== callId || !item || item.role !== "tool")
        return
      const current = call()
      full.value = {
        ...current,
        input: item.input,
        outputText: transcriptText(item),
        outputImages: transcriptImages(item),
        ...(item.details === undefined ? {} : { details: item.details }),
        truncated: false,
      }
    },
    { immediate: true },
  )
  return () => full.value ?? call()
}
