<template>
  <span class="field-wrap" :class="props.class">
    <Tooltip type="description" @open-change="onOpenChange">
      <TooltipTrigger>
        <template #render="{ props: trigger }">
          <span ref="host" v-bind="stripTrigger(trigger)" class="field-trigger">
            <TextFieldRoot
              v-bind="{
                ...$attrs,
                ...(modelValue === undefined ? {} : { modelValue }),
              }"
              :size="size"
              :invalid="invalid"
              class="inner-field"
              :class="{ mono }"
              @update:model-value="emit('update:modelValue', $event)"
            />
          </span>
        </template>
      </TooltipTrigger>

      <TooltipContent>{{ text }}</TooltipContent>
    </Tooltip>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, type HTMLAttributes } from "vue"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string | number
    size?: "s" | "m"
    invalid?: boolean
    mono?: boolean
    class?: HTMLAttributes["class"]
  }>(),
  { size: "m", invalid: false, mono: false, class: undefined },
)
const emit = defineEmits<{ "update:modelValue": [value: string] }>()
const host = ref<HTMLElement | null>(null)
const text = computed(() => String(props.modelValue ?? ""))

function stripTrigger(trigger: Record<string, unknown>): Record<string, unknown> {
  const { type: _type, ...rest } = trigger
  return rest
}

function onOpenChange(open: boolean, details: { cancel: () => void }) {
  if (!open) return
  const input = host.value?.querySelector<HTMLInputElement>("input")
  if (!text.value || !input || input.scrollWidth <= input.clientWidth + 1) details.cancel()
}
</script>

<style scoped>
.field-wrap {
  display: inline-flex;
  max-inline-size: 100%;
}

.field-trigger {
  display: flex;
  flex: 1;
  min-width: 0;
  inline-size: 100%;
}

.inner-field {
  inline-size: 100%;
}

.mono {
  font-family: var(--font-mono);
}

:deep([data-text-field-input]) {
  box-sizing: border-box;
  padding-inline-end: calc(var(--space-xs) - var(--border-width));
}

:deep([data-text-field-input]:not(:focus)) {
  text-overflow: ellipsis;
}
</style>
