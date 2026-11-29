<template>
  <Tooltip>
    <TooltipTrigger>
      <template #render="{ props: part }">
        <button v-bind="part" type="button" class="setting-tip" :aria-label="label || text">
          <InfoIcon class="size-icon-sm" aria-hidden="true" />
        </button>
      </template>
    </TooltipTrigger>

    <TooltipContent :side="side">{{ text }}</TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { InfoIcon } from "@components/icons/index.js"

withDefaults(
  defineProps<{
    text: string
    label?: string | undefined
    side?: "top" | "bottom" | "left" | "right"
  }>(),
  { label: undefined, side: "top" },
)
</script>

<style scoped>
.setting-tip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--radius-min);
  background: none;
  color: var(--fg-muted);
  cursor: help;
  vertical-align: middle;
}

.setting-tip:hover {
  color: var(--fg);
}

.setting-tip:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: 1px;
}
</style>
