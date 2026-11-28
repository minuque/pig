<template>
  <div
    ref="shell"
    class="shell"
    :class="[sbClass, { 'is-narrow': isNarrow, 'is-sliding': sliding }]"
  >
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
      @layout-change="onLayoutChange"
      @layout-commit="onCommit"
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
import { computed, provide, shallowRef, useTemplateRef, watch } from "vue"
import { useEventListener } from "@vueuse/core"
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
import { prefersReducedMotion, slideTiming, slideX } from "@utils/motion.js"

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

provide(leftPanelKey, { leftOpen, sbState, setSbState, toggle, isNarrow })

const sliding = shallowRef(false)
let slides: Animation[] = []
let wasCollapsed = !docked.value
let toggling = false

function slideParts() {
  const root = shell.value
  const nav = root?.querySelector<HTMLElement>(".sidebar > *")
  const content = root?.querySelector<HTMLElement>(".content")

  return root && nav && content ? { root, nav, content } : undefined
}

function stopSlide() {
  for (const animation of slides) animation.cancel()
  slides = []
}

function slide(
  open: boolean,
  width: number,
  contentFrom: number,
  navFrom: number,
  timing = slideTiming(),
) {
  const parts = slideParts()

  if (!parts || prefersReducedMotion()) return
  const { root, nav, content } = parts

  stopSlide()
  sliding.value = true
  root.classList.add("is-sliding")
  nav.style.setProperty("min-inline-size", `${width}px`)
  const animations = [
    slideX(content, contentFrom, 0, timing),
    slideX(nav, navFrom, open ? 0 : -width, timing),
  ]

  slides = animations
  Promise.all(animations.map((animation) => animation.finished)).then(
    () => {
      sliding.value = false
      root.classList.remove("is-sliding")
      nav.style.removeProperty("min-inline-size")
      stopSlide()
    },
    () => {},
  )
}

function edges() {
  const parts = slideParts()

  return parts
    ? {
        start: parts.root.getBoundingClientRect().left,
        nav: parts.nav.getBoundingClientRect().left,
        content: parts.content.getBoundingClientRect().left,
      }
    : undefined
}

watch([docked, isNarrow], ([open, narrow], [wasOpen, wasNarrow]) => {
  if (open === wasOpen || panels.isCollapsed("sidebar") === !open) return

  const before = !narrow && !wasNarrow ? edges() : undefined
  const timing = before && slideTiming()
  const width = storedPanelWidth()

  stopSlide()
  wasCollapsed = !open
  toggling = true
  if (open) {
    panels.expand("sidebar")
    panels.resize("sidebar", `${width}px`)
  } else {
    panels.collapse("sidebar")
  }
  toggling = false

  if (before)
    slide(
      open,
      width,
      before.content - before.start - (open ? width : 0),
      before.nav - before.start,
      timing,
    )
})

function onLayoutChange() {
  const collapsed = panels.isCollapsed("sidebar")

  if (collapsed !== wasCollapsed && !isNarrow.value)
    slide(
      !collapsed,
      LEFT_PANEL_MIN,
      collapsed ? LEFT_PANEL_MIN : -LEFT_PANEL_MIN,
      collapsed ? 0 : -LEFT_PANEL_MIN,
    )
  wasCollapsed = collapsed
}

function onCommit(layout: number[]) {
  if (isNarrow.value || toggling) return

  if (panels.isCollapsed("sidebar")) {
    if (leftOpen.value) setSbState("offcanvas")
    return
  }

  if (!leftOpen.value) setSbState("expanded")
  persistPanelWidth(((shell.value?.clientWidth ?? 0) * (layout[0] ?? 0)) / 100)
}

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

.shell.is-sliding .sidebar {
  overflow: visible;
}

.shell.is-sliding .sidebar > * {
  background: var(--sidebar);
  box-shadow: inset calc(-1 * var(--border-width)) 0 var(--border-subtle);
}

.sidebar:not([data-collapsed]) {
  border-inline-end: var(--border-width) solid var(--border-subtle);
}

.resizer {
  z-index: var(--z-resizer);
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
