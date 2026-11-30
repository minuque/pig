<template>
  <span data-slot="flow-number">
    <Transition name="flow-number">
      <span :key="slot.id" data-slot="flow-number-slot">{{ slot.text }}</span>
    </Transition>
  </span>
</template>

<script setup lang="ts">
import { shallowRef, watch } from "vue"

const props = defineProps<{ text: string }>()

let slotId = 0
const slot = shallowRef({ id: slotId, text: props.text })

watch(
  () => props.text,
  (text) => {
    slot.value = { id: ++slotId, text }
  },
)
</script>

<style>
:where([data-slot="flow-number"]) {
  display: inline-grid;
  align-items: baseline;
  justify-items: start;
  max-width: 100%;
  font-variant-numeric: tabular-nums;
}

:where([data-slot="flow-number-slot"]) {
  grid-area: 1 / 1;
  min-width: 0;
  max-width: 100%;
}
</style>
