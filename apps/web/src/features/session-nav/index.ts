import { computed, inject, provide, shallowRef, watch, type InjectionKey, type Ref } from "vue"
import { useRouter } from "vue-router"
import type { useLocalWorkspaces } from "@client/local-cwd.js"
import type { useGatewayClient } from "@client/gateway-connection.js"
import type { SessionContext } from "@features/session/index.js"
import type { ArchiveProjectView } from "@features/settings/index.js"
import ProjectIcon from "@features/session-nav/components/ProjectIcon.vue"
import { useWorkspaceAdmin } from "@features/session-nav/hooks/use-workspace-admin.js"
import { useProjectPrefs } from "@features/session-nav/hooks/use-project-prefs.js"
import { useSessionCards } from "@features/session-nav/hooks/use-session-cards.js"
import { useSessionMarkers } from "@features/session-nav/hooks/use-session-markers.js"
import { useSessionOpen } from "@features/session-nav/hooks/use-session-open.js"
import { useRevealNewSessions } from "@features/session-nav/hooks/use-reveal-new-sessions.js"
import { useWorkspaceNav } from "@features/session-nav/hooks/use-workspace-nav.js"
import { projectMonogram, sessionRecency, workspaceName } from "@features/session-nav/lib/format.js"
import { projectIconColorOf, projectIconTone } from "@features/session-nav/lib/project-prefs.js"
import { conversationItemCount, sessionCardFoot } from "@features/session-nav/lib/session-list.js"
import { sessionTitle } from "@features/session/index.js"
import type {
  SessionCardLive,
  SidebarPlacement,
  SidebarRowFoot,
  SidebarSessionState,
} from "@features/session-nav/type.js"

export { workspaceName } from "@features/session-nav/lib/format.js"

export { ProjectIcon }

export {
  SESSION_DROP_EVENT,
  sessionDropTargetAttrs,
  type DroppedSession,
} from "@features/session-nav/lib/context-drag.js"

export type NavContext = ReturnType<typeof createNav>

export const navKey: InjectionKey<NavContext> = Symbol("nav")

function createNav(
  pi: ReturnType<typeof useGatewayClient>,
  cwd: ReturnType<typeof useLocalWorkspaces>,
  session: SessionContext,
  waitingIds: Ref<ReadonlyMap<string, unknown>>,
) {
  const router = useRouter()
  const {
    highlightedSessionId: baseHighlightedSessionId,
    openSession: baseOpenSession,
    cancelPendingOpen,
    primeSession,
  } = useSessionOpen(session.sessionId, router, session.loadHistory)
  const navError = shallowRef("")
  const cards = useSessionCards(pi.connected, pi.workspaceGit, pi.refreshWorkspaceGit)
  const activeSessionRunning = computed(() => session.projection.value?.running ?? false)
  const nav = useWorkspaceNav(pi.sessions, cwd, navError, {
    sessionId: session.sessionId,
    isRunning: (id) =>
      (session.sessionId.value === id && activeSessionRunning.value) ||
      session.backgroundRunningIds.value.has(id),
    leave: () => closeSession(),
    refreshSessions: pi.refreshSessions,
  })
  const markers = useSessionMarkers(nav.allSessions, session.sessionId)
  const { iconOf } = useProjectPrefs()
  const projectByCwd = computed(() => {
    const map = new Map<string, ArchiveProjectView>()
    const cwds = new Set<string>(nav.workspaces.value)

    for (const item of nav.allSessions.value) {
      if (item.cwd) cwds.add(item.cwd)
    }

    for (const cwd of cwds) {
      const name = workspaceName(cwd)
      const choice = iconOf(cwd)

      map.set(cwd, {
        cwd,
        name,
        monogram: projectMonogram(name),
        tone: projectIconTone(choice?.color ?? projectIconColorOf(cwd)),
        iconName: choice?.name,
      })
    }

    return map
  })
  const highlightedSessionId = computed(
    () => baseHighlightedSessionId.value ?? nav.draftSessionId.value,
  )
  const bySessionId = computed(() => new Map(nav.allSessions.value.map((item) => [item.id, item])))
  const childrenByParent = computed(() => {
    const map = new Map<string, string[]>()

    for (const item of nav.allSessions.value) {
      if (!item.parentSessionId) continue
      const list = map.get(item.parentSessionId)

      if (list) list.push(item.id)
      else map.set(item.parentSessionId, [item.id])
    }

    return map
  })
  const liveCard = shallowRef<SessionCardLive>()

  watch(
    () => {
      const liveId = session.sessionId.value
      const projection = session.projection.value

      if (!liveId || !projection) return undefined
      return {
        sessionId: liveId,
        messageCount: conversationItemCount(session.transcript.value),
        model: projection.model,
      } satisfies SessionCardLive
    },
    (next) => {
      const prev = liveCard.value

      if (
        prev?.sessionId === next?.sessionId &&
        prev?.messageCount === next?.messageCount &&
        prev?.model?.provider === next?.model?.provider &&
        prev?.model?.id === next?.model?.id
      )
        return
      liveCard.value = next
    },
    { flush: "sync", immediate: true },
  )

  let prevRunningIds: ReadonlySet<string> = new Set()
  const runningIds = computed(() => {
    const ids = new Set(session.backgroundRunningIds.value)
    const liveId = session.sessionId.value

    if (liveId && activeSessionRunning.value) ids.add(liveId)

    if (ids.size === prevRunningIds.size) {
      let same = true

      for (const id of ids) {
        if (!prevRunningIds.has(id)) {
          same = false
          break
        }
      }

      if (same) return prevRunningIds
    }

    prevRunningIds = ids
    return ids
  })

  function rowState(itemId: string): SidebarSessionState | undefined {
    const isRunning = runningIds.value.has(itemId)

    if (waitingIds.value.has(itemId)) return "waiting"

    if (isRunning) return "running"

    const finished = markers.finishedOf(itemId)

    if (finished === "error") return "error"
    return finished === "complete" ? "unread" : undefined
  }

  const baseCardFootById = computed(() => {
    const extras = cards.sessionCards.value
    const feet = new Map<string, SidebarRowFoot>()
    const byId = bySessionId.value

    for (const item of nav.allSessions.value) {
      const foot = sessionCardFoot(item.id, extras, undefined)
      const parent = item.parentSessionId ? byId.get(item.parentSessionId) : undefined
      const git = item.cwd ? cards.workspaceGit.value.get(item.cwd) : undefined

      feet.set(item.id, {
        ...foot,
        state: rowState(item.id),
        ...(session.draftSessionIds.value.has(item.id) ? { draft: true } : {}),
        ...(git ? { git } : {}),
        ...(parent
          ? {
              parent: {
                id: parent.id,
                title: sessionTitle(parent),
                cwd: parent.cwd,
                updatedAt: sessionRecency(parent),
                model: sessionCardFoot(parent.id, extras, undefined).model,
              },
            }
          : {}),
      })
    }

    return feet
  })
  const cardFootById = computed(() => {
    const base = baseCardFootById.value
    const live = liveCard.value

    if (!live) return base
    const extras = cards.sessionCards.value
    const foot = sessionCardFoot(live.sessionId, extras, live)
    const prev = base.get(live.sessionId)
    const children = childrenByParent.value.get(live.sessionId)

    if (!prev && !children?.length) return base
    const feet = new Map(base)

    if (prev) {
      feet.set(live.sessionId, {
        ...prev,
        ...foot,
        state: rowState(live.sessionId),
      })
    }

    if (children) {
      for (const childId of children) {
        const childFoot = feet.get(childId)

        if (!childFoot?.parent) continue
        feet.set(childId, {
          ...childFoot,
          parent: { ...childFoot.parent, model: foot.model },
        })
      }
    }

    return feet
  })
  const placements = computed(() => {
    const running = runningIds.value
    const settled = markers.settledIds.value
    const map = new Map<string, SidebarPlacement>()

    for (const item of nav.listedSessions.value) {
      map.set(item.id, { running: running.has(item.id), settled: settled.has(item.id) })
    }

    return map
  })

  function placementOf(id: string): SidebarPlacement {
    return placements.value.get(id) ?? { running: false, settled: false }
  }

  useRevealNewSessions(nav.listedSessions, placements, nav.expandSection, pi.connected)

  const runningSince = shallowRef<Record<string, number>>({})

  watch(
    runningIds,
    (ids) => {
      const previous = runningSince.value
      const previousIds = Object.keys(previous)

      if (previousIds.length === ids.size && previousIds.every((id) => ids.has(id))) return

      const next: Record<string, number> = {}
      const now = Date.now()

      for (const id of ids) next[id] = previous[id] ?? now
      runningSince.value = next
    },
    { immediate: true },
  )

  function closeSession(): void {
    cancelPendingOpen()
    void router.replace("/")
  }

  return {
    groups: nav.groups,
    allSessions: nav.allSessions,
    listedSessions: nav.listedSessions,
    projectByCwd,
    runningIds,
    cardFootById,
    revealMore: nav.revealMore,
    collapseGroup: nav.collapseGroup,
    sectionsFor: (include?: Parameters<typeof nav.sectionsFor>[2]) =>
      nav.sectionsFor(markers.pinnedOrder, placementOf, include),
    searchSessions: nav.searchSessions,
    revealSession: (id: string, include?: Parameters<typeof nav.revealSession>[3]) =>
      nav.revealSession(id, markers.pinnedOrder.value, placementOf, include),
    moreBySection: nav.moreBySection,
    runningSince,
    settledIds: markers.settledIds,
    settle: markers.settle,
    unsettle: markers.unsettle,
    expandedSections: nav.expandedSections,
    toggleSection: nav.toggleSection,
    expandSection: nav.expandSection,
    pinnedIds: markers.pinnedIds,
    pinnedSessions: markers.pinnedSessions,
    togglePinned: markers.togglePinned,
    markFinished: markers.markFinished,
    reorderPinned: markers.reorderPinned,
    pinAt: markers.pinAt,
    connected: pi.connected,
    snapshotReady: pi.snapshotReady,
    navError,
    lastCwd: cwd.lastCwd,
    activeWorkspaceId: computed(() => session.projection.value?.cwd),
    highlightedSessionId,
    openSession: baseOpenSession,
    primeSession,
    closeSession,
    cancelPendingOpen,
    setDraftSession: nav.setDraftSession,
    ...useWorkspaceAdmin({
      local: cwd,
      groups: nav.groups,
      allSessions: nav.allSessions,
      runningIds,
      addWorkspace: nav.addWorkspace,
      addingWorkspace: nav.addingWorkspace,
      deleteSessions: nav.deleteSessions,
      dropDraftSession: nav.dropDraftSession,
    }),
    renameSession: nav.renameSession,
    discardDraft: session.discardDraft,
    deleteSession: nav.deleteSession,
    deleteSessions: nav.deleteSessions,
    archiveSessions: nav.archiveSessions,
    unarchiveSessions: nav.unarchiveSessions,
  }
}

export function provideNav(
  pi: ReturnType<typeof useGatewayClient>,
  cwd: ReturnType<typeof useLocalWorkspaces>,
  session: SessionContext,
  waitingIds: Ref<ReadonlyMap<string, unknown>>,
) {
  const nav = createNav(pi, cwd, session, waitingIds)
  provide(navKey, nav)
  return nav
}

export function useNav(): NavContext {
  const nav = inject(navKey)

  if (!nav) throw new Error("useNav() 需要在 provideNav() 之后调用")
  return nav
}
