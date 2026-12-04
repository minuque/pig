import { shallowRef } from "vue"
import type { GatewaySession, SessionState } from "@client/gateway-session.js"
import type { Task, TranscriptItem } from "@/types/common-type.js"
import type { HistoryStore } from "@features/session/hooks/use-session-history.js"
import {
  liveCoveredCount,
  NO_TOOL_STARTS,
  recordToolStartedAt,
} from "@features/session/lib/transcript-timeline.js"

function coalesceByFrame<T>(publish: (value: T) => void, fallbackMs = 32) {
  let pending: T | undefined
  let hasPending = false
  let windowOpen = false
  let epoch = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let rafId = 0

  function clearTimers() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }

    if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId)
    rafId = 0
  }

  function flush() {
    if (!hasPending) return
    const value = pending
    pending = undefined
    hasPending = false
    publish(value as T)
  }

  function openWindow(currentEpoch: number) {
    let settled = false
    const step = () => {
      if (settled || currentEpoch !== epoch) return
      settled = true
      clearTimers()

      if (!hasPending) {
        windowOpen = false
        return
      }

      flush()

      if (currentEpoch === epoch) openWindow(currentEpoch)
    }

    if (typeof requestAnimationFrame === "function") rafId = requestAnimationFrame(step)
    timer = setTimeout(step, fallbackMs)
  }

  return {
    push(value: T) {
      pending = value
      hasPending = true

      if (windowOpen) return
      windowOpen = true
      const currentEpoch = epoch
      queueMicrotask(() => {
        if (currentEpoch !== epoch) return
        flush()

        if (currentEpoch === epoch) openWindow(currentEpoch)
      })
    },
    cancel() {
      epoch += 1
      pending = undefined
      hasPending = false
      windowOpen = false
      clearTimers()
    },
  }
}

const TOOL_STARTED_AT_MAX = 200
const liveSeqs = new WeakMap<LiveSubscription, number>()

export interface ForegroundOwner {
  state(next: SessionState): void
  revision(id: string): void
}

export interface LiveSubscription {
  session: GatewaySession
  foreground: boolean
  owner: ForegroundOwner | undefined
  running: boolean
  idlePending: boolean
  usageRevision: number | undefined
  lastState: SessionState | undefined
  liveItems: Map<string, TranscriptItem>
  toolStartedAt: Map<string, number>
  stop: () => void
}

export type BackgroundIdleResult = "sent" | "done"

export function hasRunningTasks(sub: LiveSubscription): boolean {
  return (
    sub.lastState?.snapshot?.tasks.some(
      (task) => task.status === "running" || task.status === "queued",
    ) ?? false
  )
}

function renameLiveItem(items: Map<string, TranscriptItem>, oldId: string, newId: string): void {
  if (!items.has(oldId) || oldId === newId) return

  const renamed = [...items.entries()].flatMap(([id, item]): [string, TranscriptItem][] => {
    if (id !== oldId) return [[id, item]]
    return items.has(newId) ? [] : [[newId, { ...item, id: newId } as TranscriptItem]]
  })

  items.clear()

  for (const [id, item] of renamed) items.set(id, item)
}

interface LiveDeps {
  history: HistoryStore
  discard(session: GatewaySession): Promise<void>
}

export function useLiveSubscriptions(deps: LiveDeps) {
  const { history, discard } = deps
  const background = new Map<string, LiveSubscription>()
  const subscriptions = new Map<string, LiveSubscription>()
  const backgroundRunningIds = shallowRef<ReadonlySet<string>>(new Set())
  let backgroundIdleHandler: ((id: string) => Promise<BackgroundIdleResult>) | undefined
  let taskObserver: ((sessionId: string, tasks: readonly Task[]) => void) | undefined

  function setBackgroundIdle(fn?: (id: string) => Promise<BackgroundIdleResult>) {
    backgroundIdleHandler = fn
  }

  function setTaskObserver(fn?: (sessionId: string, tasks: readonly Task[]) => void) {
    taskObserver = fn
  }

  function syncBackgroundRunning() {
    const next = new Set<string>()

    for (const [id, sub] of background) if (sub.running) next.add(id)
    const previous = backgroundRunningIds.value

    if (next.size !== previous.size || [...next].some((id) => !previous.has(id)))
      backgroundRunningIds.value = next
  }

  function takeBackground() {
    const pooled = [...background.values()]

    background.clear()
    syncBackgroundRunning()

    for (const sub of pooled) {
      const id = sub.session.id

      if (id) history.releaseLive(id)
      sub.stop()
    }

    return pooled
  }

  function dropBackground() {
    for (const sub of takeBackground()) void discard(sub.session)
  }

  async function reattachBackground() {
    for (const [id, sub] of [...background]) {
      try {
        await sub.session.reattach()
      } catch {
        if (background.get(id) !== sub) continue
        background.delete(id)
        history.releaseLive(id)
        sub.stop()
        void discard(sub.session)
      }
    }

    syncBackgroundRunning()
  }

  function retireBackground(sub: LiveSubscription) {
    const id = sub.session.id

    if (!id || background.get(id) !== sub || hasRunningTasks(sub)) return
    background.delete(id)
    history.releaseLive(id)
    sub.stop()
    void discard(sub.session)
    syncBackgroundRunning()
  }

  function pruneLiveAfterLoad(sub: LiveSubscription, id: string, seqBeforeLoad: number) {
    if (sub.liveItems.size === 0) return
    const currentSeq = liveSeqs.get(sub) ?? 0
    const persisted = history.timelineSource(id).persisted
    const liveList = [...sub.liveItems.values()]
    const coveredPrefix = liveCoveredCount(persisted, liveList)
    const coveredIds = new Set(liveList.slice(0, coveredPrefix).map((item) => item.id))
    const activeIds = new Set(sub.lastState?.transcript.map((item) => item.id))
    const persistedIds = new Set(persisted.map((item) => item.id))
    const persistedToolCallIds = new Set(
      persisted.flatMap((item) => (item.role === "tool" ? [item.toolCallId] : [])),
    )

    if (!sub.running && currentSeq === seqBeforeLoad && persisted.length > 0) {
      const allCovered = liveList.every(
        (item) =>
          coveredIds.has(item.id) ||
          persistedIds.has(item.id) ||
          (item.role === "tool" && persistedToolCallIds.has(item.toolCallId)),
      )

      if (allCovered) {
        sub.liveItems.clear()
        history.clearLive(id)
        return
      }
    }

    let changed = false

    for (const [itemId, item] of sub.liveItems) {
      if (activeIds.has(itemId)) continue

      if (item.role === "assistant" && item.status === "streaming") continue

      if (item.role === "tool" && item.status === "running") continue

      if (
        coveredIds.has(itemId) ||
        persistedIds.has(itemId) ||
        (item.role === "tool" && persistedToolCallIds.has(item.toolCallId))
      ) {
        sub.liveItems.delete(itemId)
        changed = true
      }
    }

    if (!changed) return

    if (sub.liveItems.size > 0) history.overlayLive(id, [...sub.liveItems.values()])
    else history.clearLive(id)
  }

  async function reloadAndPrune(sub: LiveSubscription, id: string, force: boolean) {
    const seqBeforeLoad = liveSeqs.get(sub) ?? 0
    await history.loadHistory(id, force ? { force: true } : undefined)
    pruneLiveAfterLoad(sub, id, seqBeforeLoad)
  }

  function subscribeLive(session: GatewaySession, owner?: ForegroundOwner): LiveSubscription {
    const sub: LiveSubscription = {
      session,
      foreground: owner !== undefined,
      owner,
      running: false,
      idlePending: false,
      usageRevision: undefined,
      lastState: undefined,
      liveItems: new Map(),
      toolStartedAt: new Map(),
      stop: () => {},
    }
    const publish = (nextState: SessionState) => {
      sub.lastState = nextState

      sub.owner?.state(nextState)

      if (nextState.snapshot) {
        const running = nextState.snapshot.phase !== "idle"

        if (running !== sub.running) {
          sub.running = running

          if (!sub.foreground) syncBackgroundRunning()
        }
      }

      const id = session.id

      if (id && nextState.snapshot) taskObserver?.(id, nextState.snapshot.tasks)

      if (sub.liveItems.size > 0 && id) history.overlayLive(id, [...sub.liveItems.values()])
      const revision = nextState.snapshot?.revision
      let reloaded = false

      if (id && revision !== undefined && revision !== sub.usageRevision) {
        const hadRevision = sub.usageRevision !== undefined
        sub.usageRevision = revision

        sub.owner?.revision(id)

        if (hadRevision) {
          reloaded = true
          void reloadAndPrune(sub, id, true)
        } else void reloadAndPrune(sub, id, false)
      }

      if (sub.foreground || sub.running) return

      const handler = backgroundIdleHandler

      if (!handler || !id) {
        if (!reloaded && id) void reloadAndPrune(sub, id, true)
        retireBackground(sub)
        return
      }

      if (sub.idlePending) return
      sub.idlePending = true
      void (async () => {
        let handed = true

        try {
          if (!reloaded) await reloadAndPrune(sub, id, true)

          while (handed && background.get(id) === sub && !sub.running) {
            handed = (await handler(id)) === "sent"

            if (handed && background.get(id) === sub && !sub.running)
              await reloadAndPrune(sub, id, true)
          }
        } catch {
        } finally {
          sub.idlePending = false
        }

        if (background.get(id) === sub && !sub.running) retireBackground(sub)
      })()
    }
    const coalesced = coalesceByFrame<SessionState>(publish, 8)
    const unsubscribe = session.subscribe((nextState) => {
      if (nextState.replacedIds) {
        for (const [oldId, newId] of nextState.replacedIds)
          renameLiveItem(sub.liveItems, oldId, newId)
      }

      for (const item of nextState.transcript) {
        sub.liveItems.set(item.id, item)
        recordToolStartedAt(sub.toolStartedAt, item)
      }

      while (sub.toolStartedAt.size > TOOL_STARTED_AT_MAX) {
        const oldest = sub.toolStartedAt.keys().next().value

        if (oldest === undefined) break
        sub.toolStartedAt.delete(oldest)
      }

      if (nextState.replacedIds?.size || nextState.transcript.length > 0)
        liveSeqs.set(sub, (liveSeqs.get(sub) ?? 0) + 1)

      coalesced.push(nextState)
    })

    sub.stop = () => {
      unsubscribe()
      coalesced.cancel()
      sub.liveItems.clear()
      sub.toolStartedAt.clear()
      liveSeqs.delete(sub)

      const id = session.id

      if (id && subscriptions.get(id) === sub) subscriptions.delete(id)
    }

    const id = session.id

    if (id) subscriptions.set(id, sub)
    return sub
  }

  function toolStartedAtFor(id: string): ReadonlyMap<string, number> {
    return subscriptions.get(id)?.toolStartedAt ?? NO_TOOL_STARTS
  }

  function backgroundSubscription(id: string) {
    return background.get(id)
  }

  function moveToBackground(sub: LiveSubscription) {
    const id = sub.session.id

    if (!id) return
    sub.foreground = false
    sub.owner = undefined
    background.set(id, sub)
    syncBackgroundRunning()
  }

  function promoteBackground(id: string, owner: ForegroundOwner) {
    const sub = background.get(id)

    if (!sub) return undefined
    background.delete(id)
    syncBackgroundRunning()
    sub.foreground = true
    sub.owner = owner
    owner.revision(id)
    return sub
  }

  return {
    backgroundRunningIds,
    subscribeLive,
    moveToBackground,
    promoteBackground,
    backgroundSubscription,
    toolStartedAtFor,
    setBackgroundIdle,
    setTaskObserver,
    takeBackground,
    dropBackground,
    reattachBackground,
  }
}
