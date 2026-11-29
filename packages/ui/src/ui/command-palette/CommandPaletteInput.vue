<template>
  <div data-slot="command-palette-input">
    <SearchIcon class="size-icon-lg" data-slot="command-palette-lead" />
    <CommandInput :aria-label="placeholder" :placeholder="placeholder" />

    <IconButton
      v-if="palette?.query.value"
      type="button"
      size="s"
      variant="ghost"
      color="neutral"
      :aria-label="labels.clearSearch"
      @click="clear"
    >
      <XIcon class="size-icon" />
    </IconButton>
  </div>
</template>

<script setup lang="ts">
import { CommandInput } from "@ui-sdk/vue/command"
import { SearchIcon, XIcon } from "@lucide/vue"
import { inject } from "vue"
import { useUiLabels } from "../../core/config.js"
import { IconButton } from "../button/index.js"
import { commandPaletteKey } from "./context.js"

defineProps<{ placeholder: string }>()

const palette = inject(commandPaletteKey, undefined)
const labels = useUiLabels()

function clear() {
  palette?.controller.setQuery("")
  palette?.controller.focus()
}
</script>

<style>
:where([data-slot="command-palette-input"]) {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-xs);
  padding: calc(var(--spacing) * 1.5) calc(var(--space-xs) * 2);
  border-block-end: var(--border-width) solid var(--glass-footer-border);
}

:where([data-slot="command-palette-input"] > [data-slot="command-palette-lead"]) {
  flex: none;
  color: var(--fg-muted);
}

:where([data-slot="command-input"]) {
  min-width: 0;
  height: calc(var(--spacing) * 8.5);
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--fg);
  font-size: var(--text-body);
}

:where([data-slot="command-input"])::placeholder {
  color: var(--fg-muted);
}
</style>
