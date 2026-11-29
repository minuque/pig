<template>
  <div
    v-bind="passAttrs"
    data-slot="slider-field"
    :data-tone="color"
    :data-disabled="disabled ? '' : undefined"
    :class="props.class"
  >
    <span v-if="label" :id="labelId" data-slot="slider-label">{{ label }}</span>

    <div data-slot="slider-shell">
      <SliderRoot
        v-slot="{ state }"
        v-bind="rootProps"
        :min="min"
        :max="max"
        :step="step"
        :orientation="orientation"
        :disabled="disabled"
        @value-change="onValueChange"
      >
        <SliderControl>
          <SliderTrack>
            <SliderIndicator />

            <SliderThumb
              v-for="(value, index) in valuesOf(state.value)"
              :key="index"
              :index="index"
              :data-edge="edgeOf(value)"
              :aria-label="thumbAriaLabel(index, valuesOf(state.value).length)"
              :aria-labelledby="thumbLabelledby"
            >
              <span data-slot="slider-grip" aria-hidden="true" />

              <span v-if="showValueBadge" data-slot="slider-badge" aria-hidden="true">
                {{ format(value) }}
              </span>
            </SliderThumb>
          </SliderTrack>
        </SliderControl>
      </SliderRoot>
    </div>

    <div v-if="showBounds" data-slot="slider-bounds" aria-hidden="true">
      <span>{{ format(min) }}</span>
      <span>{{ format(max) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { computed, useAttrs, useId } from "vue"
import {
  Slider as SliderRoot,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/vue/slider"
import type { ToneColor } from "../../core/types.js"

defineOptions({ inheritAttrs: false })

interface SliderProps {
  modelValue?: number[] | undefined
  min?: number
  max?: number
  step?: number
  orientation?: "horizontal" | "vertical"
  disabled?: boolean
  class?: HTMLAttributes["class"]
  color?: ToneColor
  label?: string
  formatValue?: (value: number) => string
  getAriaLabel?: (index: number) => string
  getAriaValueText?: (value: number) => string
  showValueBadge?: boolean
  showBounds?: boolean
}

const props = withDefaults(defineProps<SliderProps>(), {
  modelValue: undefined,
  min: 0,
  max: 100,
  step: 1,
  orientation: "horizontal",
  disabled: false,
  class: undefined,
  showValueBadge: true,
  showBounds: true,
})
const emit = defineEmits<{ "update:modelValue": [value: number[]] }>()
const attrs = useAttrs()
const labelId = useId()
const rootProps = computed(() => ({
  ...(props.modelValue === undefined ? {} : { value: props.modelValue }),
  ...(props.getAriaValueText ? { format: props.getAriaValueText } : {}),
}))
const thumbLabelledby = computed(
  () => (attrs["aria-labelledby"] as string | undefined) ?? (props.label ? labelId : undefined),
)
const passAttrs = computed(() => {
  const rest = { ...attrs }
  delete rest["aria-label"]
  delete rest["aria-labelledby"]
  return rest
})

function valuesOf(value: number | number[]) {
  return Array.isArray(value) ? value : [value]
}

function onValueChange(value: number | number[]) {
  emit("update:modelValue", valuesOf(value))
}

function format(value: number) {
  return props.formatValue?.(value) ?? String(value)
}

function edgeOf(value: number) {
  if (value <= props.min) return "start"

  if (value >= props.max) return "end"
  return undefined
}

function thumbAriaLabel(index: number, total: number) {
  if (props.getAriaLabel) return props.getAriaLabel(index)
  return total > 1 ? undefined : (attrs["aria-label"] as string | undefined)
}
</script>

<style>
:where([data-slot="slider-field"]) {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  inline-size: 100%;
  font-size: var(--text-meta);
}

:where([data-slot="slider-field"][data-disabled]) {
  opacity: var(--opacity-disabled);
}

:where([data-slot="slider-label"]) {
  color: var(--fg);
  font-weight: var(--font-weight-medium);
}

:where([data-slot="slider-shell"]) {
  padding: var(--space-2xs);
  border-radius: var(--radius-control);
  background: var(--slider-track-bg);
  box-shadow: var(--slider-track-ring);
  block-size: var(--control-sm);
}

:where([data-slot="slider"]) {
  block-size: 100%;
  inline-size: 100%;
}

:where([data-slot="slider-control"]) {
  display: flex;
  align-items: center;
  block-size: 100%;
  inline-size: 100%;
  user-select: none;
}

:where([data-slot="slider-track"]) {
  position: relative;
  flex-grow: 1;
  block-size: 100%;
  margin-inline: var(--space-xs);
}

:where([data-slot="slider-indicator"]) {
  box-sizing: content-box;
  margin-inline-start: calc(var(--space-xs) * -1);
  padding-inline-end: var(--space-md);
  background: var(--slider-range-bg);
  box-shadow:
    0 0 0 var(--border-width) var(--border),
    var(--control-shadow);
}

:where([data-slot="slider-field"][data-tone]) :where([data-slot="slider-indicator"]) {
  background: var(--tone);
}

:where([data-slot="slider-thumb"]) {
  display: block;
  outline: 0;
  cursor: grab;
  inline-size: var(--space-md);
  block-size: 100%;
}

:where([data-slot="slider-indicator"]),
:where([data-slot="slider-thumb"]) {
  border-radius: var(--radius-min);
}

:where([data-slot="slider-thumb"]:active) {
  cursor: grabbing;
}

:where([data-slot="slider-thumb"]:has(:focus-visible)) {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}

:where([data-slot="slider-thumb"][data-disabled]) {
  cursor: not-allowed;
}

:where([data-slot="slider-grip"]) {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-start: 50%;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--slider-grip);
  transform: translate(-50%, -50%);
  pointer-events: none;
  inline-size: calc(var(--border-width) * 2);
  block-size: 50%;
}

:where([data-slot="slider-badge"]) {
  position: absolute;
  inset-block-start: 100%;
  inset-inline-start: 50%;
  z-index: var(--z-sticky);
  margin-block-start: calc(var(--space-sm) - var(--border-width));
  padding: var(--border-width) calc(var(--space-2xs) * 1.5);
  border-radius: var(--radius-min);
  background: var(--fg);
  color: var(--fg-inverse);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}

:where([data-slot="slider-thumb"][data-edge="start"]) :where([data-slot="slider-badge"]) {
  inset-inline-start: 0;
  transform: none;
}

:where([data-slot="slider-thumb"][data-edge="end"]) :where([data-slot="slider-badge"]) {
  inset-inline: auto 0;
  transform: none;
}

@media (prefers-reduced-motion: no-preference) {
  :where([data-slot="slider-indicator"]) {
    transition:
      inset-inline-start var(--duration-normal) var(--ease-out),
      width var(--duration-normal) var(--ease-out);
  }

  :where([data-slot="slider-thumb"]) {
    transition: inset-inline var(--duration-normal) var(--ease-out);
  }

  :where([data-slot="slider-grip"]) {
    transition: block-size var(--duration-normal) var(--ease-spring);
  }

  :where([data-slot="slider"][data-dragging])
    :where([data-slot="slider-indicator"], [data-slot="slider-thumb"]) {
    transition-duration: 0s;
  }
}

:where([data-slot="slider"][data-dragging]) :where([data-slot="slider-grip"]) {
  block-size: 70%;
}

:where([data-slot="slider-bounds"]) {
  display: flex;
  justify-content: space-between;
  padding-inline: var(--space-2xs);
  color: var(--fg-muted);
  font-variant-numeric: tabular-nums;
}
</style>
