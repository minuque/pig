import { computed, inject, provide, shallowRef, type InjectionKey } from "vue"
import { updatePreferences, userPreferences } from "@client/preferences.js"
import { readFlag, readPref, writeFlag } from "@utils/storage.js"
import { LEFT_PANEL_STATE_KEY, storedPanelWidth } from "@components/layout/hooks/use-left-panel.js"
import { openTaskSessionKey } from "@features/transcript-view/index.js"
import { dismissTasks, readDismissed } from "@features/session-rail/lib/task-list.js"
import {
  RAIL_SECTIONS,
  type RailLayout,
  type RailSectionId,
} from "@features/session-rail/lib/sections.js"

const RAIL_DOCKED_MIN = 1112

type RailMode = "docked" | "popover"

function railModeOf(width: number): RailMode {
  return width >= RAIL_DOCKED_MIN ? "docked" : "popover"
}

export interface OpenChild {
  sessionId: string
  agent: string
}

export type RailPane =
  | { kind: "tasks"; focus?: string | undefined }
  | { kind: "child"; child: OpenChild }

const DOCKED_KEY = "pig.rail.docked"

function initialPanelWidth(): number {
  if (typeof window === "undefined") return 0
  const inner = window.innerWidth

  if (
    (typeof matchMedia === "function" && matchMedia("(max-width: 900px)").matches) ||
    readPref(LEFT_PANEL_STATE_KEY) === "offcanvas"
  )
    return inner
  return Math.max(0, inner - storedPanelWidth())
}

function useSessionRailState() {
  const pane = shallowRef<RailPane>()
  let paneOwner: string | undefined
  const dismissed = shallowRef<string[]>([])
  const layout = computed(() => userPreferences.value.railLayout)
  const docked = shallowRef(readFlag(DOCKED_KEY))
  const width = shallowRef(initialPanelWidth())
  const drawerInset = shallowRef<string>()
  const mode = computed(() => railModeOf(width.value))
  const dockedShown = computed(() => docked.value && mode.value === "docked")
  const toggled = (list: RailSectionId[], id: RailSectionId) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id]

  function update(patch: Partial<RailLayout>) {
    updatePreferences({ railLayout: { ...layout.value, ...patch } })
  }

  function openPane(next: RailPane) {
    pane.value = next
  }

  return {
    pane,
    openPane,
    openChild(child: OpenChild) {
      openPane({ kind: "child", child })
    },
    closePane() {
      pane.value = undefined
    },
    enterSession(sessionId: string | undefined) {
      if (sessionId !== paneOwner) pane.value = undefined
      paneOwner = sessionId
      dismissed.value = sessionId ? readDismissed(sessionId) : []
    },
    dismissed,
    dismiss(sessionId: string, ids: readonly string[]) {
      if (ids.length) dismissed.value = dismissTasks(sessionId, ids)
    },
    docked,
    dockedShown,
    mode,
    setWidth(next: number) {
      width.value = next
    },
    drawerInset,
    setDrawerInset(next: string) {
      drawerInset.value = next
    },
    toggleDocked() {
      docked.value = !docked.value
      writeFlag(DOCKED_KEY, docked.value)
    },
    layout,
    toggleOpen(id: RailSectionId) {
      update({ closed: toggled(layout.value.closed, id) })
    },
    setAllOpen(open: boolean) {
      update({ closed: open ? [] : [...RAIL_SECTIONS] })
    },
    toggleHidden(id: RailSectionId) {
      update({ hidden: toggled(layout.value.hidden, id) })
    },
  }
}

export type SessionRailContext = ReturnType<typeof useSessionRailState>

const key: InjectionKey<SessionRailContext> = Symbol("session-rail")

export function provideSessionRail() {
  const state = useSessionRailState()
  provide(key, state)
  provide(openTaskSessionKey, state.openChild)
  return state
}

export function useSessionRail(): SessionRailContext | undefined {
  return inject(key, undefined)
}
