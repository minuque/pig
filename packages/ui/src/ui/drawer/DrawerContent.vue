<template>
  <DrawerBackdrop v-if="props.backdrop" />

  <DrawerContentPrimitive v-bind="$attrs" :class="props.class">
    <slot />
  </DrawerContentPrimitive>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { DrawerBackdrop, DrawerContent as DrawerContentPrimitive } from "@ui-sdk/vue/drawer"

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{ class?: HTMLAttributes["class"]; backdrop?: boolean }>(), {
  class: undefined,
  backdrop: false,
})
</script>

<style>
:where([data-slot="drawer-backdrop"]) {
  position: fixed;
  inset: 0;
  background-color: var(--overlay);
}

:where([data-slot="drawer-viewport"]) {
  position: fixed;
  inset: var(--drawer-inset, 0);
  display: flex;
  justify-content: flex-end;
  pointer-events: none;
}

:where([data-slot="drawer-viewport"][data-side="left"]) {
  justify-content: flex-start;
}

:where([data-slot="drawer-content"]) {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  block-size: 100%;
  overflow: hidden;
  background-color: var(--bg);
  box-shadow: var(--shadow-dialog);
  color: var(--fg);
  outline: none;
  pointer-events: auto;
}
</style>
