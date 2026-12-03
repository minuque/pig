<template>
  <CardRow :id="field.id" class="row">
    <div class="copy">
      <div class="title">
        <h4 class="label">{{ field.title }}</h4>
        <SettingReset v-if="!field.isDefault()" @reset="emit('reset')" />
      </div>

      <p class="desc">{{ field.hint }}</p>
    </div>

    <div class="field-control">
      <SettingTextField
        :model-value="modelValue"
        class="setting-control"
        mono
        :disabled="saving"
        :invalid="Boolean(error)"
        :aria-label="field.title"
        v-bind="fieldAttrs"
        @update:model-value="emit('update:modelValue', $event)"
        @blur="emit('commit')"
        @keydown.enter="emit('commit')"
      />
      <p class="field-error" role="status" aria-live="polite">{{ error ?? "" }}</p>
    </div>
  </CardRow>
</template>

<script setup lang="ts">
import { computed } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import SettingTextField from "@features/settings/components/SettingTextField.vue"
import type { AdvancedFieldSpec } from "@features/settings/lib/pi-settings-advanced.js"
import { CardRow } from "@pig/ui/card"

const props = defineProps<{
  field: AdvancedFieldSpec
  modelValue: string
  error?: string | undefined
  saving: boolean
}>()

const emit = defineEmits<{
  "update:modelValue": [value: string]
  commit: []
  reset: []
}>()

const fieldAttrs = computed(() => {
  const inputmode =
    props.field.kind === "text" ? undefined : props.field.kind === "timeout" ? "text" : "numeric"

  return {
    ...(inputmode ? { inputmode } : {}),
    ...(props.field.placeholder !== undefined ? { placeholder: props.field.placeholder } : {}),
  }
})
</script>

<style scoped src="./pane.css"></style>
