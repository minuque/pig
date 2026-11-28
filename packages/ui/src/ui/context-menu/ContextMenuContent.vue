<template>
  <MenuContent
    side="right"
    align="start"
    :side-offset="2"
    :collision-padding="collisionPadding"
    :data-tone="color"
    data-menu-content
    :class="['reveal-menu', props.class]"
  >
    <div data-menu-viewport>
      <slot />
    </div>
  </MenuContent>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { MenuContent } from "@ui-sdk/vue/menu"
import type { ToneColor } from "../../core/types.js"

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    collisionPadding?: number
    color?: ToneColor
  }>(),
  { class: undefined, collisionPadding: 10 },
)
</script>
