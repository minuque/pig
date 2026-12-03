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
          @toggle-expand="emit('toggleExpand', row.id, $event)"
          @toggle-tool="(id, open) => emit('toggleTool', row.id, id, open)"
        />

        <TaskNotice v-else-if="row.role === 'task'" :task="row.task" />

        <AskRecord v-else-if="row.role === 'ask'" :row="row" />

        <TimelineEvent
          v-else-if="row.role === 'event'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="emit('toggleExpand', row.id, $event)"
        />

        <TimelineAlert
          v-else-if="row.role === 'alert'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="emit('toggleExpand', row.id, $event)"
        />

        <ExtensionMessage
          v-else-if="row.role === 'extension'"
          :row="row"
          :open="isExpand(row.id) ?? false"
          @toggle="emit('toggleExpand', row.id, $event)"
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
  ref,
  shallowRef,
  toRef,
  useTemplateRef,
  watch,
} from "vue"
import { useIntersectionObserver } from "@vueuse/core"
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
import type { TimelineTurn } from "@features/transcript-view/type.js"

const HIDE_DELAY_MS = 300

const props = defineProps<{
  turn: TimelineTurn
  sessionId: string
  running: boolean
  isExpand: (id: string) => boolean | undefined
  expandedTools: Map<string, boolean>
  viewport: HTMLElement | null
  heights: Map<string, number>
  pinned: boolean
  highlightedEntry?: HighlightedEntry | null
}>()
const emit = defineEmits<{
  toggleExpand: [id: string, open: boolean]
  toggleTool: [rowId: string, id: string, open: boolean]
}>()
const entering = injectRowEntrance()
const shown = ref(props.pinned)
const settling = ref(false)
const measuredHeight = shallowRef<number | undefined>(props.heights.get(props.turn.id))
const root = useTemplateRef("root")
let hideTimer: ReturnType<typeof setTimeout> | undefined
let intersecting = false
let disposed = false
let mountSeq = 0

const deferredStyle = computed(() => {
  if (shown.value && !settling.value) return undefined
  const height =
    measuredHeight.value ?? props.heights.get(props.turn.id) ?? estimateTurnHeight(props.turn)
  return { minBlockSize: `${height}px` }
})

function cancelHide() {
  if (!hideTimer) return
  clearTimeout(hideTimer)
  hideTimer = undefined
}

async function showTurn(force: boolean) {
  if (shown.value || disposed) return
  const seq = ++mountSeq

  if (!isTurnMarkdownCached(props.turn, props.sessionId)) {
    await prewarmTurnMarkdown(props.turn, props.sessionId)

    if (disposed || seq !== mountSeq || (!force && !intersecting && !props.pinned)) return
  }

  settling.value = true
  shown.value = true
  await nextTick()
  await nextTick()

  if (!disposed && seq === mountSeq) settling.value = false
}

function scheduleHide() {
  mountSeq += 1

  if (hideTimer || !shown.value || props.pinned) return
  hideTimer = setTimeout(() => {
    hideTimer = undefined
    const el = root.value

    if (!el || intersecting || props.pinned || !shown.value) return
    const selection = typeof window !== "undefined" ? window.getSelection() : null

    if (
      selection &&
      selection.rangeCount > 0 &&
      !selection.isCollapsed &&
      selection.containsNode(el, true)
    )
      return
    const height = el.offsetHeight

    if (height > 0) {
      measuredHeight.value = height
      props.heights.set(props.turn.id, height)
    }

    settling.value = false
    shown.value = false
  }, HIDE_DELAY_MS)
}

useIntersectionObserver(
  root,
  ([entry]) => {
    if (!entry) return
    intersecting = entry.isIntersecting

    if (intersecting) {
      cancelHide()
      void showTurn(false)
      return
    }

    scheduleHide()
  },
  { root: toRef(props, "viewport"), rootMargin: "120% 0px" },
)

watch(
  () => props.pinned,
  (pinned) => {
    if (!pinned) {
      if (!intersecting) scheduleHide()
      return
    }

    cancelHide()
    void showTurn(true)
  },
)

onBeforeUnmount(() => {
  disposed = true
  mountSeq += 1
  cancelHide()
})
</script>

<style scoped>
.turn {
  box-sizing: border-box;
  width: 100%;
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
