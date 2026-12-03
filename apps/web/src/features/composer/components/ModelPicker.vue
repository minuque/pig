<template>
  <Popover v-model:open="open">
    <PopoverTrigger>
      <template #render="{ props: part }">
        <Button
          v-bind="part"
          variant="ghost"
          color="neutral"
          size="s"
          class="selector"
          :disabled="disabled"
          :aria-label="t('composer.selectModel', { model: triggerText })"
        >
          <span class="selector-icon" aria-hidden="true">
            <VendorMark
              v-if="current.vendor"
              :vendor="current.vendor.id"
              :name="current.vendor.name"
              :size="16"
            />
          </span>

          <span class="selector-labels">
            <span class="selector-name">{{ label }}</span>
            <RollText v-if="effortLabel" class="selector-effort" :text="effortLabel" />
          </span>

          <slot name="trailing" />
        </Button>
      </template>
    </PopoverTrigger>

    <ModelPickerPanel
      v-model:open="open"
      :catalog="catalog"
      :model="model"
      :level="level"
      :locked="locked"
      @pick="emit('update:model', $event)"
      @update:level="emit('update:level', $event)"
    />
  </Popover>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "@i18n/index.js"
import { Button } from "@pig/ui/button"
import { Popover, PopoverTrigger } from "@pig/ui/popover"
import { RollText } from "@pig/ui/roll-text"
import VendorMark from "@components/icons/VendorMark.vue"
import ModelPickerPanel from "@features/composer/components/ModelPickerPanel.vue"
import { resolveModelInfo } from "@features/composer/lib/model-preset.js"
import {
  displayThinkingLevel,
  formatThinkingLevel,
  pickerTriggerText,
} from "@utils/thinking-level.js"
import type { ComposerModel, ComposerVendor } from "@features/composer/type.js"

const props = withDefaults(
  defineProps<{
    catalog: ComposerVendor[]
    model: ComposerModel | undefined
    level?: string
    disabled?: boolean
    locked?: boolean
  }>(),
  { level: "", disabled: false, locked: false },
)
const emit = defineEmits<{
  "update:model": [value: ComposerModel]
  "update:level": [value: string]
}>()
const open = defineModel<boolean>("open", { default: false })
const { t } = useI18n()
const current = computed(() => resolveModelInfo(props.catalog, props.model))
const label = computed(() => current.value.model?.name ?? props.model?.id ?? "—")
const effortLabel = computed(() =>
  formatThinkingLevel(displayThinkingLevel(props.level, current.value.levels)),
)
const triggerText = computed(() =>
  pickerTriggerText(label.value, props.level, current.value.levels),
)
</script>

<style scoped>
.selector[data-button] {
  min-width: 0;
  min-inline-size: 9rem;
  flex-shrink: 1;
  justify-content: flex-end;
  margin: 0;
  gap: var(--space-xs);
  color: var(--fg);
  font-size: var(--text-body);
}

@container (max-width: 360px) {
  .selector[data-button] {
    min-inline-size: 0;
    justify-content: flex-start;
  }
}

.selector-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  inline-size: var(--icon-lg);
  block-size: var(--icon-lg);
}

.selector[data-button]:not(:disabled):hover {
  background-color: var(--bg-hover);
}

.selector[data-button][data-open] {
  background-color: var(--bg-selected);
}

.selector-labels {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
}

.selector-name {
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selector-effort {
  flex: none;
  color: var(--fg-secondary);
}
</style>
