<template>
  <CardRow id="setting-thinking-budgets" class="row row-stack">
    <div class="copy">
      <div class="title">
        <h4 class="label">{{ t("settings.pi.thinkingBudgets") }}</h4>
        <SettingReset v-if="hasBudgets" @reset="resetBudgets" />
      </div>

      <p class="desc">{{ t("settings.pi.thinkingBudgetsHint") }}</p>
    </div>

    <div class="budget-grid">
      <label v-for="key in KEYS" :key="key" class="budget-item">
        <span class="budget-label">{{ key }}</span>
        <TextFieldRoot
          :model-value="drafts[key]"
          size="s"
          class="mono"
          inputmode="numeric"
          :disabled="saving"
          :invalid="Boolean(errors[key])"
          :placeholder="t('settings.pi.defaultPlaceholder')"
          :aria-label="`${t('settings.pi.thinkingBudgets')} ${key}`"
          @update:model-value="onDraft(key, $event)"
          @blur="commit(key)"
          @keydown.enter="commit(key)"
        />
      </label>
    </div>

    <p v-if="errorText" class="field-error">{{ errorText }}</p>
  </CardRow>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import { parseNonNegativeInt } from "@features/settings/lib/pi-settings-view.js"
import { useI18n } from "@i18n/index.js"
import { CardRow } from "@pig/ui/card"
import { TextFieldRoot } from "@pig/ui/text-field"
import type { PiSettingsPatch, PiThinkingBudgetsView } from "@/types/common-type.js"

const KEYS = ["minimal", "low", "medium", "high"] as const
type BudgetKey = (typeof KEYS)[number]

const props = defineProps<{
  budgets: PiThinkingBudgetsView
  saving: boolean
}>()
const emit = defineEmits<{ update: [patch: PiSettingsPatch] }>()

const { t } = useI18n()
const drafts = reactive<Record<BudgetKey, string>>({
  minimal: "",
  low: "",
  medium: "",
  high: "",
})
const errors = reactive<Partial<Record<BudgetKey, string>>>({})
const hasBudgets = computed(() => Object.values(props.budgets).some((value) => value !== null))
const errorText = computed(() => KEYS.map((key) => errors[key]).find(Boolean))

watch(
  () => props.budgets,
  (next) => {
    for (const key of KEYS) {
      drafts[key] = next[key] === null ? "" : String(next[key])
      delete errors[key]
    }
  },
  { immediate: true, deep: true },
)

function onDraft(key: BudgetKey, value: string) {
  drafts[key] = value
  delete errors[key]
}

function commit(key: BudgetKey) {
  const parsed = parseNonNegativeInt(drafts[key])

  if (!parsed.ok) {
    errors[key] = t("settings.pi.invalidInt")
    return
  }

  if (parsed.value === props.budgets[key]) {
    drafts[key] = parsed.value === null ? "" : String(parsed.value)
    return
  }

  emit("update", { thinkingBudgets: { [key]: parsed.value } })
}

function resetBudgets() {
  for (const key of KEYS) delete errors[key]
  emit("update", { thinkingBudgets: { minimal: null, low: null, medium: null, high: null } })
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.row-stack {
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-sm);
}

.mono {
  font-family: var(--font-mono);
}

.budget-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--space-sm);
}

.budget-item {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}

.budget-label {
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

.field-error {
  margin: 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

@media (max-width: 720px) {
  .budget-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
