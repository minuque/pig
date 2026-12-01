<template>
  <span data-slot="flow-number">{{ format(shown) }}</span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from "vue"

const TWEEN_MS = 400

const props = withDefaults(
  defineProps<{
    value: number
    format?: (value: number) => string
  }>(),
  { format: (value: number) => String(value) },
)

const shown = shallowRef(props.value)
let frame: number | undefined

function stop() {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
}

watch(
  () => props.value,
  (target) => {
    stop()

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.value = target
      return
    }

    const from = shown.value
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / TWEEN_MS)
      shown.value = Math.round(from + (target - from) * (1 - (1 - progress) ** 3))
      frame = progress < 1 ? requestAnimationFrame(step) : undefined
    }

    frame = requestAnimationFrame(step)
  },
)

onBeforeUnmount(stop)
</script>

<style>
:where([data-slot="flow-number"]) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
