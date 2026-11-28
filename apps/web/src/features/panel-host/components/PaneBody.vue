<template>
  <div ref="root" class="pane-body">
    <div
      ref="track"
      class="pane-track"
      :style="{ '--pane-index': index }"
      @transitionend="onTrackTransitionEnd"
    >
      <section
        v-for="view in PANE_VIEWS"
        :key="view"
        class="pane-view"
        :data-view="view"
        :inert="view !== current || undefined"
      >
        <slot v-if="view === 'chat' || mounted.has(view)" :name="view" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowReactive, useTemplateRef, watch } from "vue"
import { useSwipePager } from "@features/panel-host/hooks/use-swipe-pager.js"
import { PANE_VIEWS, type PaneView } from "@features/panel-host/lib/pane-view.js"
import { prefersReducedMotion } from "@utils/motion.js"

const UNMOUNT_FALLBACK_MS = 400
const props = defineProps<{ current: PaneView }>()
const emit = defineEmits<{ step: [delta: 1 | -1] }>()
const root = useTemplateRef("root")
const track = useTemplateRef("track")
const index = computed(() => PANE_VIEWS.indexOf(props.current))
const mounted = shallowReactive(new Set<PaneView>(["chat", props.current]))
let unmountTimer: ReturnType<typeof setTimeout> | undefined

function cancelUnmount() {
  if (!unmountTimer) return
  clearTimeout(unmountTimer)
  unmountTimer = undefined
}

function unmountInactiveFiles() {
  cancelUnmount()

  if (props.current === "chat") mounted.delete("files")
}

function onTrackTransitionEnd(event: TransitionEvent) {
  if (event.target !== track.value || event.propertyName !== "transform") return
  unmountInactiveFiles()
}

watch(
  () => props.current,
  (view) => {
    if (view === "files") {
      cancelUnmount()
      mounted.add("files")
      return
    }

    if (!mounted.has("files")) return

    if (prefersReducedMotion()) {
      unmountInactiveFiles()
      return
    }

    cancelUnmount()
    unmountTimer = setTimeout(unmountInactiveFiles, UNMOUNT_FALLBACK_MS)
  },
  { immediate: true },
)

onBeforeUnmount(cancelUnmount)

useSwipePager(root, (delta) => emit("step", delta))
</script>

<style scoped>
.pane-body {
  position: relative;
  flex: 1;
  display: flex;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.pane-track {
  flex: 1;
  display: grid;
  grid-auto-columns: 100%;
  grid-auto-flow: column;
  min-width: 0;
  min-height: 0;
  transform: translateX(calc(var(--pane-index) * -100%));
  transition: transform var(--duration-slow) var(--ease-out);
}

.pane-view {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.pane-view[data-view="files"] {
  padding: 0 var(--space-sm) calc(var(--space-sm) + env(safe-area-inset-bottom, 0px));
}

@media (prefers-reduced-motion: reduce) {
  .pane-track {
    transition: none;
  }
}
</style>
