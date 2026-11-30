<template>
  <div ref="shell" class="shell" :class="[sbClass, { 'is-narrow': isNarrow }]">
    <aside
      v-if="isNarrow"
      class="drawer"
      :class="[sbState]"
      :inert="isOffcanvas"
      :aria-hidden="isOffcanvas"
    >
      <slot name="sidebar" :on-navigate="closeMobilePanels" />
    </aside>

    <Resizable
      class="shell-panels"
      :controller="panels"
      :disabled="isNarrow"
      @layout-commit="onLayoutCommit"
    >
      <ResizablePanel
        id="sidebar"
        class="sidebar"
        :default-size="initialSize"
        :min-size="`${LEFT_PANEL_MIN}px`"
        :max-size="`${LEFT_PANEL_MAX}px`"
        collapsible
        :collapsed-size="0"
      >
        <slot v-if="!isNarrow" name="sidebar" :on-navigate="closeMobilePanels" />
      </ResizablePanel>

      <ResizableHandle>
        <template #render="{ props: part }">
          <ResizeHandle v-bind="part" class="resizer" />
        </template>
      </ResizableHandle>

      <ResizablePanel id="content" class="content" :min-size="`${CONTENT_MIN_WIDTH}px`">
        <main>
          <slot />
        </main>
      </ResizablePanel>
    </Resizable>

    <WindowControls :has-running-sessions="hasRunningSessions" />
  </div>
</template>

<script setup lang="ts">
import { computed, provide, shallowRef, useTemplateRef } from "vue"
import { useEventListener, useMutationObserver } from "@vueuse/core"
import {
  createResizableController,
  Resizable,
  ResizableHandle,
  ResizablePanel,
  type ResizableSize,
} from "@ui-sdk/vue/resizable"
import {
  CONTENT_MIN_WIDTH,
  LEFT_PANEL_MAX,
  LEFT_PANEL_MIN,
  leftPanelKey,
  persistPanelWidth,
  storedPanelWidth,
  useLeftPanel,
} from "@components/layout/hooks/use-left-panel.js"
import { ResizeHandle } from "@pig/ui/resize-handle"
import WindowControls from "@components/layout/WindowControls.vue"
import { usePanelSlide } from "@components/layout/hooks/use-panel-slide.js"

defineProps<{ hasRunningSessions?: boolean | undefined }>()

defineSlots<{
  default(): unknown
  sidebar(props: { onNavigate: () => void }): unknown
}>()

const { leftOpen, sbState, setSbState, isNarrow, toggle, closeMobilePanels } = useLeftPanel()
const panels = createResizableController()
const shell = useTemplateRef("shell")
const docked = computed(() => leftOpen.value && !isNarrow.value)
const initialSize: ResizableSize = docked.value ? `${storedPanelWidth()}px` : 0
const sbClass = computed(() => `sb-${sbState.value}`)
const isOffcanvas = computed(() => sbState.value === "offcanvas")

const { animating, onLayoutCommit } = usePanelSlide({
  controller: panels,
  id: "sidebar",
  open: docked,
  setOpen: (open) => setSbState(open ? "expanded" : "offcanvas"),
  parts() {
    const root = shell.value
    const panel = root?.querySelector<HTMLElement>(".sidebar")
    const inner = panel?.querySelector<HTMLElement>(":scope > *")
    const content = root?.querySelector<HTMLElement>(".content")
    return panel && inner && content ? { panel, inner, content } : undefined
  },
  disabled: isNarrow,
  onExpand: () => panels.resize("sidebar", `${storedPanelWidth()}px`),
  onCommit: (layout) =>
    persistPanelWidth(((shell.value?.clientWidth ?? 0) * (layout[0] ?? 0)) / 100),
})

const dragging = shallowRef(false)

useMutationObserver(
  () => shell.value?.querySelector(".shell-panels"),
  (records) => {
    const group = records[0]?.target

    if (group instanceof HTMLElement) dragging.value = group.hasAttribute("data-dragging")
  },
  { attributes: true, attributeFilter: ["data-dragging"] },
)

provide(leftPanelKey, {
  leftOpen,
  sbState,
  setSbState,
  toggle,
  isNarrow,
  resizing: computed(() => dragging.value || animating.value),
})

useEventListener(window, "keydown", (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "b") return
  event.preventDefault()
  toggle()
})
</script>

<style scoped>
.shell {
  position: relative;
  height: 100vh;
  display: flex;
  overflow: hidden;
  background: var(--bg);
}

.shell-panels {
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.sidebar,
.drawer {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--sidebar);
  contain: layout style;
}

.sidebar:not([data-collapsed]) {
  border-inline-end: var(--border-width) solid var(--border-subtle);
}

.resizer {
  z-index: var(--z-raise);
  align-self: stretch;
  width: 0;
}

html[data-pig-desktop-platform="darwin"] .resizer {
  margin-block-start: var(--titlebar-inset);
}

.content {
  display: flex;
  min-width: 0;
  min-height: 0;
}

main {
  position: relative;
  z-index: 0;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg);
}

.shell.is-narrow .resizer {
  display: none;
}

@media (max-width: 900px) {
  .shell {
    height: 100dvh;
  }

  .drawer {
    position: fixed;
    z-index: var(--z-drawer);
    inset-block: 0;
    inset-inline-start: 0;
    width: min(88vw, 360px);
    visibility: hidden;
    transform: translateX(-105%);
    transition:
      transform var(--duration-normal) var(--ease-out),
      visibility 0s linear var(--duration-normal);
    box-shadow: var(--shadow-dialog);
  }

  .drawer.expanded {
    visibility: visible;
    transform: translateX(0);
    transition:
      transform var(--duration-normal) var(--ease-out),
      visibility 0s linear;
  }
}

@media (prefers-reduced-motion: reduce) {
  .drawer {
    transition: none;
  }
}
</style>
