<template>
  <div class="transcript-shell">
    <TranscriptMinimap
      v-if="rows.length && minimapItems.length >= MINIMAP_MIN_ITEMS"
      :items="minimapItems"
      :in-view-ids="inViewIds"
      :current-id="minimapCurrentId"
      :hit-strip-width="hitStripWidth"
      @select="selectMinimapItem"
    />

    <div
      id="transcript-panel"
      ref="viewport"
      class="transcript-viewport"
      @scroll="onTranscriptScroll"
      @wheel="onTranscriptWheel"
      @pointerdown="onPointerDown"
    >
      <div class="transcript-edge-top edge-veil-top" aria-hidden="true"></div>

      <div class="transcript-frame">
        <div v-if="rows.length ? initialWarm : running" ref="column" class="transcript">
          <div ref="list" class="transcript-list">
            <div class="timeline-rows">
              <template v-for="(turn, turnIndex) in turns" :key="turn.id">
                <TurnRow
                  :turn="turn"
                  :session-id="sessionId"
                  :running="running"
                  :is-expand="isExpand"
                  :expanded-tools="expandedTools"
                  :heights="turnHeights"
                  :pinned="isTurnPinned(turn, turnIndex)"
                  :highlighted-entry="highlightedEntry"
                  @toggle-expand="onToggleExpand"
                  @toggle-tool="onToggleTool"
                />
              </template>
            </div>

            <slot name="queue" />
          </div>
        </div>

        <div class="transcript-aside"><slot /></div>
      </div>
    </div>

    <div class="transcript-edge-bottom" aria-hidden="true"></div>

    <AssistantSelectionToolbar :viewport="isActive ? viewport : null" />
    <Tooltip :controller="timestampTooltip">
      <TooltipContent v-slot="{ state }" side="top">
        {{ typeof state?.payload === "string" ? state.payload : "" }}
      </TooltipContent>
    </Tooltip>
    <HistoryFailed v-if="retryHistory && !readyFrame" :retry="retryHistory" />
    <SessionLoading v-else-if="!readyFrame" />
  </div>
</template>

<script lang="ts">
import type { TranscriptPositionStore } from "@features/transcript-view/hooks/use-transcript-position.js"

const POSITION_STORE_MAX = 32
const positionStore: TranscriptPositionStore = {
  memory: new Map(),
  anchors: new Map(),
}

function trimPositionStore() {
  while (positionStore.memory.size > POSITION_STORE_MAX) {
    const oldest = positionStore.memory.keys().next().value

    if (oldest === undefined) break
    positionStore.memory.delete(oldest)
  }

  while (positionStore.anchors.size > POSITION_STORE_MAX) {
    const oldest = positionStore.anchors.keys().next().value

    if (oldest === undefined) break
    positionStore.anchors.delete(oldest)
  }
}
</script>

<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onActivated,
  onBeforeUnmount,
  onDeactivated,
  provide,
  shallowRef,
  toRef,
  useTemplateRef,
  watch,
} from "vue"
import { leftPanelKey } from "@components/layout/hooks/use-left-panel.js"
import { Tooltip, TooltipContent, createTooltipController } from "@pig/ui/tooltip"
import { durationOf, easingOf, prefersReducedMotion } from "@utils/motion.js"
import { lockWidth } from "@utils/width-lock.js"
import AssistantSelectionToolbar from "@features/transcript-view/components/AssistantSelectionToolbar.vue"
import HistoryFailed from "@features/transcript-view/components/HistoryFailed.vue"
import { timestampTooltipKey } from "@features/transcript-view/components/MessageTimestamp.vue"
import SessionLoading from "@features/transcript-view/components/SessionLoading.vue"
import TranscriptMinimap from "@features/transcript-view/components/TranscriptMinimap.vue"
import TurnRow from "@features/transcript-view/components/TurnRow.vue"
import { useTranscriptExpand } from "@features/transcript-view/hooks/use-transcript-expand.js"
import { useTranscriptFollow } from "@features/transcript-view/hooks/use-transcript-follow.js"
import { useTranscriptJump } from "@features/transcript-view/hooks/use-transcript-jump.js"
import { useTranscriptMinimap } from "@features/transcript-view/hooks/use-transcript-minimap.js"
import { useTranscriptPosition } from "@features/transcript-view/hooks/use-transcript-position.js"
import { useTranscriptReveal } from "@features/transcript-view/hooks/use-transcript-edge.js"
import { useRowEntrance } from "@features/transcript-view/hooks/use-row-entrance.js"
import { provideTurnVisibility } from "@features/transcript-view/hooks/use-turn-visibility.js"
import { useTurnStatus } from "@features/transcript-view/hooks/use-turn-status.js"
import { TRANSCRIPT_SESSION_ID } from "@features/transcript-view/hooks/use-full-tool-output.js"
import { hideThinkingBlock } from "@client/pi-settings.js"
import type { ReplyJumpTarget } from "@features/transcript-view/index.js"
import type { SessionPhase, TranscriptItem } from "@/types/common-type.js"
import type { TurnTiming } from "@/types/common-type.js"
import { MINIMAP_MIN_ITEMS } from "@features/transcript-view/lib/transcript-minimap.js"
import type {
  TimelineRow,
  TimelineTurn,
  TranscriptMinimapItem,
} from "@features/transcript-view/type.js"
import {
  createTimelineRowsBuilder,
  visibleTimelineRows,
} from "@features/transcript-view/lib/transcript-rows.js"
import { eagerStartIndex, turnHeightsOf } from "@features/transcript-view/lib/shown-turns.js"
import {
  isTurnMarkdownCached,
  prewarmTurnMarkdown,
} from "@features/transcript-view/lib/markdown-parse.js"
import { turnOutputTokens } from "@features/transcript-view/lib/transcript-activity.js"
import {
  historyPrepended,
  shouldShowScrollToLatest,
} from "@features/transcript-view/lib/transcript-scroll.js"
import { reuseTimelineRows } from "@features/transcript-view/lib/transcript-row-reuse.js"

function groupTimelineTurns(rows: readonly TimelineRow[]): TimelineTurn[] {
  const turns: TimelineTurn[] = []

  for (const row of rows) {
    const last = turns.at(-1)

    if (!last || row.role === "user") {
      turns.push({
        id: row.role === "user" ? row.id : `orphan:${row.id}`,
        rows: [row],
      })
    } else last.rows.push(row)
  }

  return turns
}

function reuseTimelineTurns(
  previous: readonly TimelineTurn[],
  next: readonly TimelineTurn[],
): TimelineTurn[] {
  if (previous.length === 0) return next as TimelineTurn[]
  const prevById = new Map(previous.map((turn) => [turn.id, turn]))
  let changed = previous.length !== next.length
  const turns = next.map((turn, index) => {
    const prev = prevById.get(turn.id)
    const rows = prev ? reuseTimelineRows(prev.rows, turn.rows) : turn.rows
    const reused = prev && prev.rows === rows ? prev : { id: turn.id, rows }

    if (reused !== previous[index]) changed = true
    return reused
  })
  return changed ? turns : (previous as TimelineTurn[])
}

const props = withDefaults(
  defineProps<{
    sessionId: string
    transcript: readonly TranscriptItem[]
    running: boolean
    phase?: SessionPhase | undefined
    sending?: boolean
    stopping?: boolean
    timings?: readonly TurnTiming[] | undefined
    jumpTarget?: ReplyJumpTarget | null
    historyReady?: boolean
    retryHistory?: (() => unknown) | undefined
  }>(),
  {
    sending: false,
    stopping: false,
    jumpTarget: null,
    historyReady: true,
    retryHistory: undefined,
  },
)
const emit = defineEmits<{
  jumpSettled: [seq: number]
}>()

provide(TRANSCRIPT_SESSION_ID, toRef(props, "sessionId"))

interface SessionTurnsCacheEntry {
  transcript: readonly TranscriptItem[]
  running: boolean
  timings: readonly TurnTiming[] | undefined
  hideThinking: boolean
  allRows: TimelineRow[]
  turns: TimelineTurn[]
}

const SESSION_TURNS_CACHE_MAX = 8
const sessionTurnsCache = new Map<string, SessionTurnsCacheEntry>()

const turns = shallowRef<TimelineTurn[]>([])
const allRows = shallowRef<TimelineRow[]>([])
const turnHeights = computed(() => turnHeightsOf(props.sessionId))
const rows = computed(() => turns.value.flatMap((turn) => turn.rows))
const rowsBuilder = createTimelineRowsBuilder()
const activeStartedAt = computed(() => {
  if (!props.running) return undefined
  const lastId = turns.value.at(-1)?.id
  const timing = props.timings?.find(
    (value) => value.userId === lastId && value.outcome === "running",
  )
  return timing?.startedAt
})
const activeOutputTokens = computed(() => {
  const turn = turns.value.at(-1)

  if (!turn) return null

  const userId = turn.id.startsWith("orphan:")
    ? turn.rows.find((row) => row.role === "user")?.id
    : turn.id
  return turnOutputTokens(props.transcript, userId)
})

watch(
  () => ({
    sessionId: props.sessionId,
    transcript: props.transcript,
    running: props.running,
    timings: props.timings,
    hideThinking: hideThinkingBlock.value,
  }),
  ({ sessionId, transcript, running, timings, hideThinking }, prev) => {
    const switched = Boolean(prev && prev.sessionId !== sessionId)

    if (switched && prev && transcript === prev.transcript && transcript.length > 0) {
      allRows.value = []
      turns.value = []
      return
    }

    const cached = sessionId ? sessionTurnsCache.get(sessionId) : undefined

    if (
      cached &&
      cached.transcript === transcript &&
      cached.running === running &&
      cached.timings === timings &&
      cached.hideThinking === hideThinking
    ) {
      sessionTurnsCache.delete(sessionId)
      sessionTurnsCache.set(sessionId, cached)
      allRows.value = cached.allRows
      turns.value = cached.turns
      return
    }

    const next = rowsBuilder.build(transcript, running, timings, sessionId)
    allRows.value = next
    const grouped = groupTimelineTurns(visibleTimelineRows(next, hideThinking))

    if (switched) {
      turns.value = grouped
    } else {
      if (
        grouped.length === 0 &&
        turns.value.length > 0 &&
        (!prev || prev.hideThinking === hideThinking)
      )
        return
      turns.value = reuseTimelineTurns(turns.value, grouped)
    }

    if (sessionId && transcript.length > 0) {
      sessionTurnsCache.delete(sessionId)
      sessionTurnsCache.set(sessionId, {
        transcript,
        running,
        timings,
        hideThinking,
        allRows: next,
        turns: turns.value,
      })

      while (sessionTurnsCache.size > SESSION_TURNS_CACHE_MAX) {
        const oldest = sessionTurnsCache.keys().next().value

        if (oldest === undefined) break
        sessionTurnsCache.delete(oldest)
      }
    }
  },
  { flush: "sync", immediate: true },
)

const isActive = shallowRef(true)
let savedAtBottom = false
let savedScrollTop: number | undefined

const timestampTooltip = createTooltipController<string>()
provide(timestampTooltipKey, timestampTooltip)

const entrance = useRowEntrance(() => ({
  sessionId: props.sessionId,
  turns: turns.value,
  live: props.running,
}))
useTurnStatus(() => ({
  rows: allRows.value,
  phase: isActive.value ? props.phase : "idle",
  sending: isActive.value && props.sending,
  stopping: isActive.value && props.stopping,
  startedAt: activeStartedAt.value,
  outputTokens: activeOutputTokens.value,
}))
const { expandedTools, isExpand, toggleExpand, toggleTool } = useTranscriptExpand(
  () => props.sessionId,
)
const viewport = useTemplateRef("viewport")
const column = useTemplateRef("column")
const list = useTemplateRef("list")
const layout = inject(leftPanelKey, undefined)

const visibility = provideTurnVisibility(viewport)

let unlockList: (() => void) | undefined

watch(
  () => layout?.resizing.value ?? false,
  (resizing) => {
    unlockList?.()
    unlockList = isActive.value && resizing ? lockWidth(list.value, "center") : undefined
  },
)

function scrollerRoot(): HTMLElement | null {
  return viewport.value
}

const {
  atBottom,
  visuallyAtBottom,
  currentScrollTop,
  syncVisual,
  pinIfNeeded,
  observeGrowth,
  observePadding,
  detachFollow,
  reset,
  onScroll,
  onWheel,
  onPointerDown,
  scrollToLatest,
  scrollToElement,
  scrollToRange,
  restoreScrollTop,
} = useTranscriptFollow(scrollerRoot, { onPin: glideList })
let historyPending = 0
const showScrollToLatest = computed(() =>
  shouldShowScrollToLatest(props.transcript.length, visuallyAtBottom.value),
)
let sizeObserver: ResizeObserver | undefined
let stopWatchers: (() => void)[] = []
let stopGrowth: (() => void) | undefined

const {
  items: minimapItems,
  inViewIds,
  currentId: minimapCurrentId,
  hitStripWidth,
} = useTranscriptMinimap(
  turns,
  { viewport, column },
  computed(() =>
    turns.value.flatMap((turn) => (turn.rows[0]?.role === "user" ? [turn.rows[0].id] : [])),
  ),
)

let listGlide: Animation | undefined

function glideList(delta: number) {
  const body = list.value

  if (!body || !entrance.takeEntered() || prefersReducedMotion()) return
  const carried = listGlide ? new DOMMatrix(getComputedStyle(body).transform).m42 : 0
  listGlide?.cancel()
  const glide = body.animate(
    [{ transform: `translateY(${carried + delta}px)` }, { transform: "none" }],
    { duration: durationOf("--duration-slow"), easing: easingOf("--ease-out") },
  )
  listGlide = glide
  glide.onfinish = () => {
    listGlide = undefined
  }
}

function onTranscriptScroll() {
  onScroll()
}

function onTranscriptWheel(event: WheelEvent) {
  onWheel(event)
}

function holdBottomOrRelease() {
  if (visuallyAtBottom.value) {
    scrollToLatest("auto")
    return
  }

  detachFollow()
  atBottom.value = false
}

function onToggleExpand(id: string, open: boolean) {
  holdBottomOrRelease()
  toggleExpand(id, open)
}

function onToggleTool(rowId: string, id: string, open: boolean) {
  holdBottomOrRelease()

  if (open) toggleExpand(rowId, true)
  toggleTool(id, open)
}

function selectMinimapItem(item: TranscriptMinimapItem) {
  const el = column.value?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(item.id)}"]`)

  if (!el) return
  detachFollow()
  atBottom.value = false
  scrollToElement(el)
}

function disconnectSizes() {
  sizeObserver?.disconnect()
  sizeObserver = undefined

  for (const stop of stopWatchers) stop()
  stopWatchers = []
}

function observeSizes() {
  disconnectSizes()
  const root = viewport.value
  const body = list.value
  const padded = column.value

  if (!root && !body && !padded) return
  sizeObserver = new ResizeObserver(() => {
    if (atBottom.value) pinIfNeeded()
    else syncVisual()
  })

  if (root) sizeObserver.observe(root)

  if (body) sizeObserver.observe(body)

  if (!padded || padded === body) return
  stopWatchers.push(observePadding(padded))
}

watch(
  [list, () => props.running, isActive],
  ([body, running, active]) => {
    stopGrowth?.()
    stopGrowth = body && running && active ? observeGrowth(body) : undefined
  },
  { flush: "post", immediate: true },
)

function pinLatest() {
  scrollToLatest("auto")
  pinIfNeeded()
}

const eagerStart = computed(() => eagerStartIndex(turns.value))
const initialWarm = shallowRef(false)
let warmSeq = 0
const { readyFrame } = useTranscriptReveal(computed(() => (initialWarm.value ? rows.value : [])))

watch(
  [() => props.sessionId, turns],
  ([sessionId, list], prev) => {
    if (prev && prev[0] !== sessionId) {
      warmSeq += 1
      initialWarm.value = false
    }

    if (initialWarm.value) return

    if (list.length === 0) {
      initialWarm.value = false
      return
    }

    const eager = list.slice(eagerStart.value)

    if (eager.every((turn) => isTurnMarkdownCached(turn, sessionId))) {
      initialWarm.value = true
      return
    }

    const seq = ++warmSeq
    void Promise.all(eager.map((turn) => prewarmTurnMarkdown(turn, sessionId))).then(() => {
      if (seq === warmSeq && props.sessionId === sessionId) initialWarm.value = true
    })
  },
  { flush: "sync", immediate: true },
)

const { forcedTurnId, highlightedEntry, resetJump } = useTranscriptJump({
  sessionId: () => props.sessionId,
  historyReady: () => props.historyReady,
  turns,
  column,
  jumpTarget: () => props.jumpTarget,
  scrollToElement,
  scrollToRange,
  pinLatest,
  onSettled: (seq) => emit("jumpSettled", seq),
})

function isTurnPinned(turn: TimelineTurn, turnIndex: number): boolean {
  if (turnIndex >= eagerStart.value || forcedTurnId.value === turn.id) return true

  if (props.running && turnIndex === turns.value.length - 1) return true
  const entryId = highlightedEntry.value?.entryId
  return Boolean(
    entryId && turn.rows.some((row) => row.role === "assistant" && row.entryId === entryId),
  )
}

function firstVisibleRow(root: HTMLElement): { el: HTMLElement; top: number } | null {
  const rootTop = root.getBoundingClientRect().top

  for (const node of root.querySelectorAll<HTMLElement>("[data-row-id]")) {
    const rect = node.getBoundingClientRect()

    if (rect.height > 0 && rect.bottom > rootTop + 1) return { el: node, top: rect.top }
  }

  return null
}

function readAnchor() {
  const root = scrollerRoot()
  const body = column.value

  if (!root || !body) return undefined
  const rootTop = root.getBoundingClientRect().top
  const nodes = body.querySelectorAll<HTMLElement>("[data-turn-id]")

  if (nodes.length === 0) return undefined
  let low = 0
  let high = nodes.length - 1
  let hit = -1

  while (low <= high) {
    const mid = (low + high) >> 1
    const rect = nodes[mid]!.getBoundingClientRect()

    if (rect.bottom > rootTop + 1) {
      hit = mid
      high = mid - 1
    } else {
      low = mid + 1
    }
  }

  for (let index = hit < 0 ? 0 : hit; index < nodes.length; index += 1) {
    const node = nodes[index]!
    const rect = node.getBoundingClientRect()
    const turnId = node.getAttribute("data-turn-id")

    if (turnId && rect.height > 0 && rect.bottom > rootTop + 1)
      return { turnId, offsetTop: rect.top - rootTop }
  }

  return undefined
}

function restoreAnchor(anchor: { turnId: string; offsetTop: number }): boolean {
  const root = scrollerRoot()
  const body = column.value

  if (!root || !body) return false
  const el = body.querySelector<HTMLElement>(`[data-turn-id="${CSS.escape(anchor.turnId)}"]`)

  if (!el) return false
  const rootTop = root.getBoundingClientRect().top
  const top = Math.max(
    0,
    root.scrollTop + (el.getBoundingClientRect().top - rootTop - anchor.offsetTop),
  )
  restoreScrollTop(top)
  return true
}

useTranscriptPosition({
  sessionId: () => props.sessionId,
  ready: () => turns.value.length > 0 && initialWarm.value && list.value !== null,
  readScrollTop: () => scrollerRoot()?.scrollTop,
  readAnchor,
  restore: restoreScrollTop,
  restoreAnchor,
  pinLatest,
  skipAutoPosition: () => props.jumpTarget?.sessionId === props.sessionId,
  onSessionChange: () => {
    resetJump()
    reset()
  },
  store: positionStore,
})

watch(turns, (next, prev) => {
  const previous = prev ?? []

  if (previous.length === 0 && next.length > 0) return

  if (historyPrepended(previous, next) && !atBottom.value) {
    const root = scrollerRoot()
    const beforeHeight = root?.scrollHeight ?? 0
    const anchor = root ? firstVisibleRow(root) : null

    historyPending += 1
    void nextTick(() => {
      if (!root) return

      if (historyPending > 0) {
        if (anchor?.el.isConnected) {
          const drift = anchor.el.getBoundingClientRect().top - anchor.top

          if (Math.abs(drift) > 0.5) root.scrollTop += drift
        } else {
          const delta = root.scrollHeight - beforeHeight

          if (delta > 0) root.scrollTop += delta
        }
      }

      historyPending -= 1
    })
    return
  }

  if (atBottom.value) void nextTick(pinIfNeeded)
})

watch(
  [viewport, list, column],
  () => {
    if (isActive.value) observeSizes()
  },
  { flush: "post" },
)

onDeactivated(() => {
  isActive.value = false
  savedAtBottom = atBottom.value
  savedScrollTop = currentScrollTop()

  if (props.sessionId) {
    if (savedAtBottom) {
      positionStore.memory.delete(props.sessionId)
      positionStore.anchors.delete(props.sessionId)
    } else {
      positionStore.memory.delete(props.sessionId)
      positionStore.memory.set(props.sessionId, savedScrollTop)
      trimPositionStore()
    }
  }

  timestampTooltip.close()
  unlockList?.()
  unlockList = undefined
  detachFollow()
  disconnectSizes()
  stopGrowth?.()
  stopGrowth = undefined
  visibility.pause()
})

onActivated(() => {
  isActive.value = true
  observeSizes()

  if (props.jumpTarget?.sessionId !== props.sessionId) {
    if (savedAtBottom) pinLatest()
    else if (savedScrollTop !== undefined) restoreScrollTop(savedScrollTop)
  }

  visibility.resume()
})

onBeforeUnmount(() => {
  disconnectSizes()
  stopGrowth?.()
  stopGrowth = undefined
  unlockList?.()
  unlockList = undefined
  timestampTooltip.close()
})

defineExpose({ showScrollToLatest, scrollToLatest })
</script>

<style scoped>
.transcript-shell {
  position: relative;
  isolation: isolate;
  min-height: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.transcript-viewport {
  position: relative;
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  overflow-anchor: auto;
  scroll-padding-bottom: var(--composer-reserve, 0px);
  --scrollbar-thumb: var(--scrollbar-color);
  scrollbar-gutter: stable both-edges;
}

.transcript-edge-top {
  background: linear-gradient(to bottom, var(--bg), transparent);
}

.transcript-edge-bottom {
  position: absolute;
  inset-inline: 0 var(--space-sm);
  inset-block-end: 0;
  z-index: var(--z-sticky);
  height: calc(var(--space-sm) + env(safe-area-inset-bottom, 0px) + var(--space-lg));
  pointer-events: none;
  background: linear-gradient(
    to top,
    var(--bg) calc(var(--space-sm) + env(safe-area-inset-bottom, 0px)),
    transparent
  );
}

.transcript-frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  min-block-size: 100%;
}

.transcript-aside {
  position: sticky;
  inset-block-start: 0;
  z-index: var(--z-sticky);
  grid-column: 2;
  display: flex;
  flex-direction: column;
  max-block-size: calc(100svh - var(--header-height));
  overflow-anchor: none;
}

.transcript {
  box-sizing: border-box;
  grid-column: 1;
  display: flex;
  flex-direction: column;
  align-self: stretch;
  width: 100%;
  min-width: 0;
  padding-top: 48px;
  overflow-y: clip;
  padding-bottom: calc(48px + var(--composer-reserve, 0px));
  padding-inline-start: max(var(--space-2xl), calc((100% - var(--content-width)) / 2));
  padding-inline-end: max(var(--space-2xl), calc((100% - var(--content-width)) / 2));
  overflow-x: clip;
}

@media (max-width: 780px) {
  .transcript {
    padding-inline: 20px;
  }
}

.transcript-list,
.timeline-rows {
  box-sizing: border-box;
  width: 100%;
}

.transcript-list {
  display: flex;
  flex: 1;
  flex-direction: column;
}
</style>
