<template>
  <div class="split-table" :data-size="size">
    <TableRoot
      ref="head"
      variant="ghost"
      :size="size"
      class="split-table-head"
      :class="{ 'has-gutter': gutter }"
      aria-hidden="true"
      inert
    >
      <slot />
    </TableRoot>

    <TableRoot ref="body" variant="ghost" :size="size" class="split-table-body">
      <slot />
    </TableRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, type ComponentPublicInstance } from "vue"
import { useEventListener, useResizeObserver } from "@vueuse/core"
import type { Size } from "@pig/ui"
import { TableRoot } from "@pig/ui/table"

defineProps<{ size: Size }>()

const head = useTemplateRef<ComponentPublicInstance>("head")
const body = useTemplateRef<ComponentPublicInstance>("body")
const gutter = shallowRef(false)

function scrollerOf(table: ComponentPublicInstance | null): HTMLElement | null {
  return (
    (table?.$el as HTMLElement | undefined)?.querySelector("[data-slot='table-scroll']") ?? null
  )
}

const headScroller = computed(() => scrollerOf(head.value))
const bodyScroller = computed(() => scrollerOf(body.value))

useEventListener(bodyScroller, "scroll", () => {
  if (headScroller.value && bodyScroller.value)
    headScroller.value.scrollLeft = bodyScroller.value.scrollLeft
})

useResizeObserver(bodyScroller, () => {
  const scroller = bodyScroller.value

  gutter.value = !!scroller && scroller.scrollHeight > scroller.clientHeight
})
</script>

<style scoped>
.split-table {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.split-table-head,
.split-table-body {
  min-width: 0;
}

.split-table :deep([data-slot="table-element"]) {
  font-size: inherit;
  line-height: inherit;
}

.split-table-head :deep([data-slot="table-scroll"]) {
  overflow: hidden;
}

.split-table-head.has-gutter :deep([data-slot="table-scroll"]) {
  scrollbar-gutter: stable;
}

.split-table-head :deep([data-slot="table-body"]),
.split-table-body :deep([data-slot="table-header"]) {
  visibility: collapse;
}

.split-table-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.split-table-body :deep([data-slot="table-scroll"]) {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.split-table-body
  :deep([data-slot="table-body"] [data-slot="table-row"]:last-child [data-slot="table-cell"]) {
  border-block-end: 0;
}
</style>
