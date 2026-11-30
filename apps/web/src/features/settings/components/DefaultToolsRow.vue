<template>
  <CardRow id="setting-default-tools" class="row row-stack">
    <div class="copy">
      <div class="title">
        <h4 class="label">{{ t("settings.pi.defaultTools") }}</h4>
        <SettingReset
          v-if="defaultTools !== null"
          @reset="emit('update', { defaultTools: null })"
        />
      </div>

      <p class="desc">
        {{
          customMode ? t("settings.pi.defaultToolsCustomHint") : t("settings.pi.defaultToolsHint")
        }}
      </p>
    </div>

    <TextFieldRoot
      v-if="customMode"
      v-model="draft"
      class="full-input mono"
      :disabled="saving"
      :aria-label="t('settings.pi.defaultTools')"
      @blur="commitCustom"
      @keydown.enter="commitCustom"
    />

    <div v-else class="tools-grid">
      <label v-for="tool in PI_BUILTIN_TOOLS" :key="tool" class="tool-option">
        <Checkbox
          size="s"
          :model-value="activeTools.has(tool)"
          :disabled="saving"
          :aria-label="tool"
          @update:model-value="onToggle(tool, Boolean($event))"
        />
        <span class="tool-name">{{ tool }}</span>
      </label>
    </div>
  </CardRow>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import {
  isDefaultToolsCustom,
  parseCustomToolsInput,
  PI_BUILTIN_TOOLS,
  selectedBuiltinTools,
  toggleBuiltinTool,
} from "@features/settings/lib/pi-settings-view.js"
import { useI18n } from "@i18n/index.js"
import { CardRow } from "@pig/ui/card"
import { Checkbox } from "@pig/ui/checkbox"
import { TextFieldRoot } from "@pig/ui/text-field"
import type { PiSettingsPatch } from "@/types/common-type.js"

const props = defineProps<{
  defaultTools: readonly string[] | null
  saving: boolean
}>()
const emit = defineEmits<{ update: [patch: PiSettingsPatch] }>()

const { t } = useI18n()
const customMode = computed(() => isDefaultToolsCustom(props.defaultTools))
const activeTools = computed(() => new Set(selectedBuiltinTools(props.defaultTools)))
const draft = ref("")

watch(
  () => props.defaultTools,
  (next) => {
    draft.value = next ? next.join(", ") : ""
  },
  { immediate: true },
)

function onToggle(name: string, checked: boolean) {
  const next = toggleBuiltinTool(props.defaultTools, name, checked)
  emit("update", { defaultTools: next })
}

function commitCustom() {
  const next = parseCustomToolsInput(draft.value)
  const prev = props.defaultTools ? props.defaultTools.join(",") : ""
  const curr = next ? next.join(",") : ""

  if (curr === prev) {
    draft.value = props.defaultTools ? props.defaultTools.join(", ") : ""
    return
  }

  emit("update", { defaultTools: next })
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.row-stack {
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-sm);
}

.full-input {
  inline-size: 100%;
}

.mono {
  font-family: var(--font-mono);
}

.tools-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: var(--space-xs) var(--space-sm);
}

.tool-option {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  cursor: pointer;
}

.tool-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
