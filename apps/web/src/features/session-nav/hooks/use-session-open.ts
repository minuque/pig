import { computed, shallowRef, watch, type Ref } from "vue"
import type { Router } from "vue-router"
import { prefetchTranscriptView } from "@features/transcript-view/index.js"

export function useSessionOpen(
  sessionId: Ref<string | undefined>,
  router: Pick<Router, "push">,
  loadHistory?: (id: string) => Promise<unknown>,
) {
  const pendingSessionId = shallowRef<string>()
  const highlightedSessionId = computed(() => pendingSessionId.value ?? sessionId.value)

  function pushSession(id: string) {
    void router.push({ name: "session", params: { sessionId: id } })
  }

  function primeSession(id: string) {
    if (id === sessionId.value || !loadHistory) return
    void loadHistory(id)
  }

  function openSession(id: string) {
    prefetchTranscriptView()

    if (id === sessionId.value) {
      cancelPendingOpen()
      return
    }

    primeSession(id)
    pendingSessionId.value = id
    pushSession(id)
  }

  function cancelPendingOpen() {
    const pending = pendingSessionId.value
    pendingSessionId.value = undefined

    if (!pending) return
    const current = sessionId.value

    if (current) pushSession(current)
    else void router.push("/")
  }

  watch(sessionId, () => {
    pendingSessionId.value = undefined
  })
  return { highlightedSessionId, openSession, cancelPendingOpen, primeSession }
}
