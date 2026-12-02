import { reactive, watch } from "vue"
import type { Task } from "@/types/common-type.js"
import type { GatewaySession } from "@client/gateway-session.js"
import type { useGatewayClient } from "@client/gateway-connection.js"
import { createAbortableOpen } from "@features/session/hooks/abortable-open.js"
import { createBackgroundSender } from "@features/session/hooks/use-background-send.js"
import { createHistoryStore } from "@features/session/hooks/use-session-history.js"
import { useLiveSubscriptions } from "@features/session/hooks/use-live-subscriptions.js"
import type { BackgroundIdleResult } from "@features/session/hooks/use-live-subscriptions.js"
import { reconcileOptimisticSends } from "@features/session/lib/transcript-timeline.js"
import type { sessionState } from "@features/session/lib/session-state.js"

const MAX_SESSION_STATES = 32

export type SessionHub = ReturnType<typeof createSessionHub>

export interface ForegroundEntry {
  remote(): GatewaySession | undefined
  handOver(): void
  reattach(): Promise<void>
}

export function createSessionHub(
  pi: Pick<ReturnType<typeof useGatewayClient>, "client" | "connected" | "bindAttachedReconnect">,
) {
  const history = createHistoryStore()
  const { raceRemoteOpen, discard } = createAbortableOpen()
  const live = useLiveSubscriptions({ history, discard })
  const states = reactive(new Map<string, ReturnType<typeof sessionState>>())
  let backgroundSendError: ((id: string, message: string) => void) | undefined
  const backgroundSend = createBackgroundSender({
    states,
    backgroundSubscription: live.backgroundSubscription,
    transcriptFor: history.transcriptFor,
    onError: (id, message) => backgroundSendError?.(id, message),
  })
  const foregrounds = new Set<ForegroundEntry>()
  const activeSessionRefs = new Map<string, number>()

  function isSessionActive(id: string): boolean {
    if ((activeSessionRefs.get(id) ?? 0) > 0) return true
    for (const entry of foregrounds) if (entry.remote()?.id === id) return true
    return false
  }

  function evictIdleStates() {
    if (states.size <= MAX_SESSION_STATES) return

    for (const [id, state] of states) {
      if (states.size <= MAX_SESSION_STATES) break
      if (isSessionActive(id) || live.backgroundSubscription(id) !== undefined) continue
      if (state.draft !== "" || state.sends.length > 0 || state.submitting || state.aborting)
        continue
      states.delete(id)
    }
  }

  function pruneSessionState(id: string) {
    const state = states.get(id)

    if (!state) return

    if (state.sends.length > 0) {
      const persisted = history.timelineSource(id).persisted

      if (persisted.length > 0)
        reconcileOptimisticSends(persisted, state.sends, !isSessionActive(id))
    }

    evictIdleStates()
  }

  function retainSession(id: string | undefined) {
    if (!id) return
    activeSessionRefs.set(id, (activeSessionRefs.get(id) ?? 0) + 1)
    evictIdleStates()
  }

  function releaseSession(id: string | undefined) {
    if (!id) return
    const next = (activeSessionRefs.get(id) ?? 0) - 1

    if (next > 0) activeSessionRefs.set(id, next)
    else activeSessionRefs.delete(id)

    pruneSessionState(id)
  }

  pi.bindAttachedReconnect(async () => {
    await pi.client.value?.reconnect()

    let failure: unknown

    for (const entry of foregrounds) {
      try {
        await entry.reattach()
      } catch (error) {
        failure ??= error
      }
    }

    await live.reattachBackground()

    if (failure) throw failure
  })

  const stopClientSync = watch(
    () => pi.client.value,
    (next, previous) => {
      if (previous && next !== previous) live.dropBackground()
    },
  )
  const stopHistoryPrune = watch(history.version, () => {
    for (const id of [...states.keys()]) pruneSessionState(id)
  })

  function registerForeground(entry: ForegroundEntry) {
    foregrounds.add(entry)
    return () => foregrounds.delete(entry)
  }

  function claim(id: string, by: ForegroundEntry) {
    for (const entry of foregrounds) if (entry !== by && entry.remote()?.id === id) entry.handOver()
  }

  function setBackgroundIdle(handler?: (id: string) => Promise<BackgroundIdleResult>) {
    live.setBackgroundIdle(handler)
  }

  function setBackgroundSendError(handler?: (id: string, message: string) => void) {
    backgroundSendError = handler
  }

  function setTaskObserver(handler?: (sessionId: string, tasks: readonly Task[]) => void) {
    live.setTaskObserver(handler)
  }

  async function dispose() {
    stopClientSync()
    stopHistoryPrune()
    activeSessionRefs.clear()
    pi.bindAttachedReconnect()
    setBackgroundIdle()
    setBackgroundSendError()
    setTaskObserver()

    for (const sub of live.takeBackground()) await discard(sub.session)
  }

  return {
    history,
    live,
    raceRemoteOpen,
    discard,
    states,
    backgroundSend,
    registerForeground,
    retainSession,
    releaseSession,
    claim,
    setBackgroundIdle,
    setBackgroundSendError,
    setTaskObserver,
    dispose,
  }
}
