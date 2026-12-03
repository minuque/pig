<template>
  <span ref="root" data-slot="roll-text" :data-gliding="gliding || undefined">
    <Transition
      name="roll-swap"
      mode="out-in"
      @before-leave="lock"
      @enter="glide"
      @after-enter="release"
      @enter-cancelled="release"
    >
      <span
        :key="slot.id"
        data-slot="roll-text-slot"
        :class="{ shimmer: slot.live && plain }"
        :data-text="slot.live && plain ? slot.text : undefined"
      >
        <slot v-if="!plain" />
        <template v-else>{{ slot.text }}</template>
      </span>
    </Transition>
  </span>
</template>

<script setup lang="ts">
import { ref, shallowRef, useSlots, useTemplateRef, watch } from "vue"

const props = defineProps<{
  text: string
  live?: boolean
}>()

const plain = !useSlots().default

type Slot = { id: number; text: string; live: boolean }

let slotId = 0
const slot = shallowRef<Slot>({ id: slotId, text: props.text, live: Boolean(props.live) })
const root = useTemplateRef<HTMLElement>("root")
const gliding = ref(false)

watch([() => props.text, () => Boolean(props.live)], ([text, live]) => {
  const prev = slot.value

  if (prev.live === live && text.startsWith(prev.text)) {
    slot.value = { ...prev, text }
    return
  }

  slot.value = { id: ++slotId, text, live }
})

function lock() {
  const node = root.value

  if (!node) return
  node.style.width = `${node.getBoundingClientRect().width}px`
  gliding.value = true
}

function glide(el: Element) {
  const node = root.value

  if (!node || !gliding.value) return
  node.style.width = `${el.getBoundingClientRect().width}px`
}

function release() {
  const node = root.value

  if (node) node.style.width = ""
  gliding.value = false
}
</script>

<style>
:where([data-slot="roll-text"]) {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  overflow: clip;
  font-variant-numeric: tabular-nums;
}

:where([data-slot="roll-text"][data-gliding]) {
  transition: width var(--duration-fast) var(--ease-swap);
}

:where([data-slot="roll-text-slot"]) {
  display: inline-block;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:where([data-slot="roll-text"][data-gliding] [data-slot="roll-text-slot"]) {
  flex: none;
  max-width: none;
}
</style>
