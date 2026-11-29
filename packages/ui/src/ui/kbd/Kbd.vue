<template>
  <kbd
    v-bind="$attrs"
    data-slot="kbd"
    :data-size="size"
    :data-variant="variant"
    :class="props.class"
  >
    <slot />
  </kbd>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import type { Size } from "../../core/types.js"

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes["class"]
    size?: Size
    variant?: "surface" | "soft" | "outline"
  }>(),
  { size: "m", variant: "surface", class: undefined },
)
</script>

<style>
:where([data-slot="kbd"]) {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  height: fit-content;
  position: relative;
  top: -0.03em;
  min-width: 1.75em;
  padding-bottom: 0.05em;
  border: 0;
  border-radius: var(--radius-min);
  font-family: var(--font-sans);
  font-weight: var(--font-weight-normal);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  vertical-align: text-top;
  white-space: nowrap;
  word-spacing: -0.1em;
  user-select: none;
  color: var(--fg);
}

:where([data-slot="kbd"][data-size="s"]) {
  padding-inline: var(--space-2xs);
}

:where([data-slot="kbd"][data-size="m"]) {
  padding-inline: calc(var(--space-2xs) * 1.5);
  line-height: calc(1em * var(--text-meta--line-height) + var(--space-2xs));
}

:where([data-slot="kbd"][data-variant="surface"]) {
  background-color: var(--bg-raised);
  box-shadow:
    inset 0 0 0 var(--border-width) var(--border-strong),
    inset 0 -1px 0 var(--border-strong);
  transition:
    box-shadow var(--duration-fast),
    background-color var(--duration-fast);
}

:where([data-slot="kbd"][data-variant="surface"]:is(:any-link, button):is([data-open])) {
  background-color: var(--bg-surface);
}

:where([data-slot="kbd"][data-variant="surface"]:is(:any-link, button):active:not([data-open])) {
  padding-top: 0.05em;
  padding-bottom: 0;
  background-color: var(--bg-hover);
  box-shadow: inset 0 0 0 var(--border-width) var(--border-strong);
}

:where([data-slot="kbd"][data-variant="soft"]) {
  background-color: var(--bg-muted);
}

:where([data-slot="kbd"][data-variant="soft"]:is(:any-link, button):is([data-open])) {
  background-color: var(--bg-hover);
}

:where([data-slot="kbd"][data-variant="soft"]:is(:any-link, button):active:not([data-open])) {
  background-color: var(--bg-emphasis);
}

:where([data-slot="kbd"][data-variant="outline"]) {
  border: var(--border-width) solid var(--border-strong);
  border-block-end-width: calc(var(--border-width) * 2);
  line-height: 1.3em;
  color: var(--fg-muted);
  font-weight: var(--font-weight-medium);
}

:where([data-slot="kbd"]:is(:any-link, button):focus-visible) {
  outline: 2px solid var(--accent-text);
}

@media (hover: hover) {
  :where([data-slot="kbd"][data-variant="surface"]:is(:any-link, button):hover) {
    background-color: var(--bg-surface);
  }

  :where([data-slot="kbd"][data-variant="soft"]:is(:any-link, button):hover) {
    background-color: var(--bg-hover);
  }
}
</style>
