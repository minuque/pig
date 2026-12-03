<template>
  <div
    ref="root"
    class="turn"
    :class="{ 'is-deferred': !shown }"
    :style="deferredStyle"
    :data-turn-id="turn.id"
    :data-row-id="shown ? undefined : turn.rows[0]?.id"
    :data-minimap-row="turn.rows[0]?.role === 'user' ? turn.rows[0].id : undefined"
  >
    <template v-if="shown">
      <div
        v-for="row in turn.rows"
        :key="row.id"
        class="row"
        :class="`row-${row.role}`"
        :data-row-id="row.id"
        :data-enter="entering(row.id) ? (row.role === 'user' ? 'lift' : 'rise') : undefined"
      >
        <UserMessage v-if="row.role === 'user'" :item="row" />

        <AssistantMessage
          v-else-if="row.role === 'assistant'"
          :item="row"
          :session-id="sessionId"
          :streaming="running && row.streaming"
          :highlight-mode="highlightedEntry?.entryId === row.entryId ? highlightedEntry.mode : null"
        />

        <ToolRun
          v-else-if="isToolRow(row)"
          :row="row"
          :expanded="isExpand(row.id)"
          :expanded-tools="expandedTools"
          @toggle-expand="rowHandlers(row.id).toggle"
          @toggle-tool="rowHandlers(row.id).toggleTool"
        />

        <TaskNotice v-else-if="row.role === 'task'" :task="row.task" />

        <AskRecord v-else-if="row.role === 'ask'" :row="row" />

        <TimelineEvent
          v-else-if="row.role === 'event'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="rowHandlers(row.id).toggle"
        />

        <TimelineAlert
          v-else-if="row.role === 'alert'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="rowHandlers(row.id).toggle"
        />

        <ExtensionMessage
          v-else-if="row.role === 'extension'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="rowHandlers(row.id).toggle"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue"
import AssistantMessage from "@features/transcript-view/components/AssistantMessage.vue"
import TaskNotice from "@features/transcript-view/components/TaskNotice.vue"
import AskRecord from "@features/transcript-view/components/AskRecord.vue"
import ExtensionMessage from "@features/transcript-view/components/events/ExtensionMessage.vue"
import TimelineAlert from "@features/transcript-view/components/events/TimelineAlert.vue"
import TimelineEvent from "@features/transcript-view/components/events/TimelineEvent.vue"
import ToolRun from "@features/transcript-view/components/tool/ToolRun.vue"
import UserMessage from "@features/transcript-view/components/UserMessage.vue"
import {
  isTurnMarkdownCached,
  prewarmTurnMarkdown,
} from "@features/transcript-view/lib/markdown-parse.js"
import { estimateTurnHeight } from "@features/transcript-view/lib/shown-turns.js"
import { isToolRow } from "@features/transcript-view/lib/transcript-rows.js"
import type { HighlightedEntry } from "@features/transcript-view/hooks/use-transcript-jump.js"
import { injectRowEntrance } from "@features/transcript-view/hooks/use-row-entrance.js"
import { injectTurnVisibility } from "@features/transcript-view/hooks/use-turn-visibility.js"
import type { TimelineTurn } from "@features/transcript-view/type.js"

const props = defineProps<{
  turn: TimelineTurn
  sessionId: string
  running: boolean
  isExpand: (id: string) => boolean | undefined
  expandedTools: Map<string, boolean>
  heights: Map<string, number>
  pinned: boolean
  highlightedEntry?: HighlightedEntry | null
}>()
const emit = defineEmits<{
  toggleExpand: [id: string, open: boolean]
  toggleTool: [rowId: string, id: string, open: boolean]
}>()
const entering = injectRowEntrance()
const visibility = injectTurnVisibility()
const shown = ref(props.pinned)
const settling = ref(false)
const measuredHeight = shallowRef<number | undefined>(props.heights.get(props.turn.id))
const root = useTemplateRef("root")
let disposed = false
let mountSeq = 0

type RowHandlers = {
  toggle: (open: boolean) => void
  toggleTool: (id: string, open: boolean) => void
}

const handlers = new Map<string, RowHandlers>()

watch(
  () => props.turn,
  (turn) => {
    const active = new Set(turn.rows.map((row) => row.id))

    for (const id of handlers.keys()) if (!active.has(id)) handlers.delete(id)
  },
)

function rowHandlers(id: string): RowHandlers {
  let entry = handlers.get(id)

  if (!entry) {
    entry = {
      toggle: (open: boolean) => emit("toggleExpand", id, open),
      toggleTool: (toolId: string, open: boolean) => emit("toggleTool", id, toolId, open),
    }
    handlers.set(id, entry)
  }

  return entry
}

const deferredStyle = computed(() => {
  if (shown.value && !settling.value) return undefined
  const height =
    measuredHeight.value ?? props.heights.get(props.turn.id) ?? estimateTurnHeight(props.turn)
  return { minBlockSize: `${height}px` }
})

async function showTurn(force: boolean) {
  if (shown.value || disposed) return
  const seq = ++mountSeq

  if (!isTurnMarkdownCached(props.turn, props.sessionId)) {
    await prewarmTurnMarkdown(props.turn, props.sessionId)

    if (
      disposed ||
      seq !== mountSeq ||
      (!force && !(root.value && visibility?.isIntersecting(root.value)) && !props.pinned)
    )
      return
  }

  settling.value = true
  shown.value = true
  await nextTick()
  await nextTick()

  if (!disposed && seq === mountSeq) settling.value = false
}

function readHideHeight(): { skip: boolean; height?: number } {
  const el = root.value

  if (!el || props.pinned || !shown.value) return { skip: true }
  const selection = typeof window !== "undefined" ? window.getSelection() : null

  if (
    selection &&
    selection.rangeCount > 0 &&
    !selection.isCollapsed &&
    selection.containsNode(el, true)
  )
    return { skip: true }
  const height = el.offsetHeight
  return height > 0 ? { skip: false, height } : { skip: false }
}

function saveHeight(height: number) {
  if (height <= 0) return
  measuredHeight.value = height
  props.heights.set(props.turn.id, height)
}

function commitHide(height?: number) {
  if (props.pinned || !shown.value || disposed) return

  if (height !== undefined) saveHeight(height)

  settling.value = false
  shown.value = false
}

onMounted(() => {
  const el = root.value

  if (!el || !visibility) return
  visibility.observe(el, {
    isPinned: () => props.pinned,
    isShown: () => shown.value,
    onEnter: () => void showTurn(false),
    readHideHeight,
    commitHide,
    saveHeight,
  })
})

watch(
  () => props.pinned,
  (pinned) => {
    const el = root.value

    if (!pinned) {
      mountSeq += 1

      if (el && !visibility?.isIntersecting(el)) visibility?.scheduleHide(el)
      return
    }

    if (el) visibility?.cancelHide(el)
    void showTurn(true)
  },
)

onBeforeUnmount(() => {
  disposed = true
  mountSeq += 1

  if (root.value) visibility?.unobserve(root.value)
})
</script>

<style scoped>
.turn {
  box-sizing: border-box;
  width: 100%;
  contain: layout style;
}

.turn + .turn {
  margin-block-start: var(--space-lg);
}

.turn.is-deferred {
  overflow-anchor: none;
}

.row {
  box-sizing: border-box;
  width: 100%;
}

.row + .row {
  margin-block-start: 20px;
}

@keyframes lift-in {
  from {
    opacity: 0;
    translate: 0 12px;
    scale: 0.97;
  }
}

.row[data-enter="lift"] {
  transform-origin: bottom right;
  animation: lift-in var(--duration-normal) var(--ease-out) backwards;
}

.row[data-enter="rise"] {
  animation: rise-in var(--duration-normal) var(--ease-out) backwards;
}

@media (prefers-reduced-motion: reduce) {
  .row[data-enter] {
    animation-name: fade-in;
  }
}

.row :deep(.stamp:not([data-pinned])) {
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--duration-fast) var(--ease-out);
}

.row:hover :deep(.stamp),
.row:focus-within :deep(.stamp) {
  opacity: 1;
  pointer-events: auto;
}

@media (hover: none) {
  .row :deep(.stamp) {
    opacity: 1;
    pointer-events: auto;
  }
}
</style>
