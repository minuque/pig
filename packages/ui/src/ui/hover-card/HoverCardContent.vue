<template>
  <HoverCardContentPrimitive
    :align="align"
    :side-offset="8"
    :collision-padding="10"
    v-bind="$attrs"
    class="reveal-menu"
    :class="props.class"
    :style="{ maxInlineSize: props.maxWidth }"
  >
    <slot />
  </HoverCardContentPrimitive>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { HoverCardContent as HoverCardContentPrimitive } from "@ui-sdk/vue/hover-card"

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    align?: "start" | "center" | "end"
    maxWidth?: string
  }>(),
  { class: undefined, align: "start", maxWidth: "480px" },
)
</script>

<style>
:where([data-slot="hover-card-content"]) {
  box-sizing: border-box;
  overflow: auto;
  padding: var(--space-sm);
  border-radius: var(--radius-card);
  max-block-size: var(--available-height);
  background-color: var(--bg-raised);
  box-shadow: var(--float-shadow);
  backdrop-filter: var(--glass-filter);
  color: var(--fg);
  transform-origin: var(--transform-origin);
}
</style>
