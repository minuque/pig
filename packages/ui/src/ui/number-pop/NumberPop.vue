<template>
  <span data-slot="number-pop">
    <span
      v-for="digit in digits"
      :key="digit.key"
      data-slot="number-pop-digit"
      :data-pop="digit.delay === null ? undefined : ''"
      :style="
        digit.delay ? { animationDelay: `calc(var(--pop-stagger) * ${digit.delay})` } : undefined
      "
    >
      {{ digit.char }}
    </span>
  </span>
</template>

<script setup lang="ts">
import { shallowRef, watch } from "vue"

const props = defineProps<{ value: number }>()

type Digit = { key: string; char: string; delay: number | null }

let seq = 0

function layout(text: string, previous: readonly Digit[] | null): Digit[] {
  const chars = [...text]
  let changed = 0
  return chars.map((char, index) => {
    const fromEnd = chars.length - index
    const before = previous?.[previous.length - fromEnd]

    if (previous === null || before?.char === char)
      return { key: before?.key ?? `${fromEnd}:${seq++}`, char, delay: null }
    const delay = Math.min(changed, 2)
    changed += 1
    return { key: `${fromEnd}:${seq++}`, char, delay }
  })
}

const digits = shallowRef(layout(String(props.value), null))

watch(
  () => props.value,
  (value) => {
    digits.value = layout(String(value), digits.value)
  },
)
</script>

<style>
:where([data-slot="number-pop"]) {
  display: inline-flex;
  align-items: baseline;
  font-variant-numeric: tabular-nums;
}

:where([data-slot="number-pop-digit"]) {
  display: inline-block;
}
</style>
