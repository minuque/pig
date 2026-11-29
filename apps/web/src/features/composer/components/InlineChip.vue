<template>
  <Tooltip>
    <TooltipTrigger>
      <template #render="{ props: part }">
        <component
          :is="as"
          v-bind="mergeProps(part, $attrs)"
          :type="as === 'button' ? 'button' : undefined"
          class="chip inline-chip"
          :data-tone="tone"
        >
          <slot name="icon" />
          <span class="inline-chip-label">{{ label }}</span>
        </component>
      </template>
    </TooltipTrigger>

    <TooltipContent side="top">{{ tip }}</TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { mergeProps } from "vue"
import type { ToneColor } from "@pig/ui"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineOptions({ inheritAttrs: false })

withDefaults(
  defineProps<{ label: string; tip: string; tone: ToneColor; as?: "span" | "button" }>(),
  {
    as: "span",
  },
)
</script>
