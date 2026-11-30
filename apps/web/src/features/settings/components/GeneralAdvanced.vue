<template>
  <Collapsible v-model:open="open" class="advanced-fold" @open-change-complete="onOpenComplete">
    <CollapsibleTrigger>
      <template #render="{ props: part }">
        <button v-bind="part" type="button" class="fold-trigger">
          <span>{{ t("settings.pi.advancedTitle") }}</span>
          <ChevronRightIcon class="fold-chevron" :data-open="open ? '' : undefined" />
        </button>
      </template>
    </CollapsibleTrigger>

    <CollapsibleContent>
      <div class="advanced-groups">
        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.compactionGroup") }}</h3>

          <CardList>
            <CardRow v-for="field in fields.compaction" :id="field.id" :key="field.key" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ field.title }}</h4>
                  <SettingReset v-if="!field.isDefault()" @reset="resetField(field)" />
                </div>

                <p class="desc">{{ field.hint }}</p>
              </div>

              <div class="field-control">
                <SettingTextField
                  :model-value="drafts[field.key]"
                  class="setting-control"
                  mono
                  inputmode="numeric"
                  :disabled="saving"
                  :invalid="Boolean(errors[field.key])"
                  :placeholder="field.placeholder"
                  :aria-label="field.title"
                  @update:model-value="onDraft(field.key, $event)"
                  @blur="commitField(field)"
                  @keydown.enter="commitField(field)"
                />
                <p v-if="errors[field.key]" class="field-error">{{ errors[field.key] }}</p>
              </div>
            </CardRow>
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.retryGroup") }}</h3>

          <CardList>
            <CardRow id="setting-retry-enabled" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ t("settings.pi.retryEnabled") }}</h4>
                  <SettingReset
                    v-if="settings.retry.enabled !== DEFAULTS.retry.enabled"
                    @reset="update({ retry: { enabled: null } })"
                  />
                </div>

                <p class="desc">{{ t("settings.pi.retryEnabledHint") }}</p>
              </div>

              <Switch
                :model-value="settings.retry.enabled"
                :disabled="saving"
                :aria-label="t('settings.pi.retryEnabled')"
                @update:model-value="update({ retry: { enabled: $event } })"
              />
            </CardRow>

            <CardRow v-for="field in fields.retry" :id="field.id" :key="field.key" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ field.title }}</h4>
                  <SettingReset v-if="!field.isDefault()" @reset="resetField(field)" />
                </div>

                <p class="desc">{{ field.hint }}</p>
              </div>

              <div class="field-control">
                <SettingTextField
                  :model-value="drafts[field.key]"
                  class="setting-control"
                  mono
                  :inputmode="field.kind === 'timeout' ? 'text' : 'numeric'"
                  :disabled="saving"
                  :invalid="Boolean(errors[field.key])"
                  :placeholder="field.placeholder"
                  :aria-label="field.title"
                  @update:model-value="onDraft(field.key, $event)"
                  @blur="commitField(field)"
                  @keydown.enter="commitField(field)"
                />
                <p v-if="errors[field.key]" class="field-error">{{ errors[field.key] }}</p>
              </div>
            </CardRow>
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.shellGroup") }}</h3>

          <CardList>
            <CardRow v-for="field in fields.shell" :id="field.id" :key="field.key" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ field.title }}</h4>
                  <SettingReset v-if="!field.isDefault()" @reset="resetField(field)" />
                </div>

                <p class="desc">{{ field.hint }}</p>
              </div>

              <div class="field-control">
                <SettingTextField
                  :model-value="drafts[field.key]"
                  class="setting-control"
                  mono
                  :disabled="saving"
                  :placeholder="field.placeholder"
                  :aria-label="field.title"
                  @update:model-value="onDraft(field.key, $event)"
                  @blur="commitField(field)"
                  @keydown.enter="commitField(field)"
                />
              </div>
            </CardRow>
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.thinkingGroup") }}</h3>

          <CardList>
            <ThinkingBudgetsRow
              :budgets="settings.thinkingBudgets"
              :saving="saving"
              @update="update($event)"
            />
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.toolsGroup") }}</h3>

          <CardList>
            <DefaultToolsRow
              :default-tools="settings.defaultTools"
              :saving="saving"
              @update="update($event)"
            />

            <CardRow id="setting-codemode-mode" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ t("settings.pi.codemodeMode") }}</h4>
                  <SettingReset
                    v-if="settings.codemode.mode !== DEFAULTS.codemode.mode"
                    @reset="update({ codemode: { mode: null } })"
                  />
                </div>

                <p class="desc">{{ t("settings.pi.codemodeModeHint") }}</p>
              </div>

              <Select
                :model-value="settings.codemode.mode"
                :disabled="saving"
                @update:model-value="onCodemodeMode"
              >
                <SelectTrigger class="setting-control" :aria-label="t('settings.pi.codemodeMode')">
                  <OverflowTooltip class="select-overflow" :text="codemodeModeLabel ?? ''" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem v-for="option in codemodeOptions" :key="option.id" :value="option.id">
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </CardRow>

            <CardRow :id="fields.codemodeBudget.id" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ fields.codemodeBudget.title }}</h4>
                  <SettingReset
                    v-if="!fields.codemodeBudget.isDefault()"
                    @reset="resetField(fields.codemodeBudget)"
                  />
                </div>

                <p class="desc">{{ fields.codemodeBudget.hint }}</p>
              </div>

              <div class="field-control">
                <SettingTextField
                  :model-value="drafts.codemodeBudget"
                  class="setting-control"
                  mono
                  inputmode="numeric"
                  :disabled="saving"
                  :invalid="Boolean(errors.codemodeBudget)"
                  :placeholder="fields.codemodeBudget.placeholder"
                  :aria-label="fields.codemodeBudget.title"
                  @update:model-value="onDraft('codemodeBudget', $event)"
                  @blur="commitField(fields.codemodeBudget)"
                  @keydown.enter="commitField(fields.codemodeBudget)"
                />
                <p v-if="errors.codemodeBudget" class="field-error">{{ errors.codemodeBudget }}</p>
              </div>
            </CardRow>
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.privacyGroup") }}</h3>

          <CardList>
            <CardRow id="setting-install-telemetry" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ t("settings.pi.installTelemetry") }}</h4>
                  <SettingReset
                    v-if="settings.enableInstallTelemetry !== DEFAULTS.enableInstallTelemetry"
                    @reset="update({ enableInstallTelemetry: null })"
                  />
                </div>

                <p class="desc">{{ t("settings.pi.installTelemetryHint") }}</p>
              </div>

              <Switch
                :model-value="settings.enableInstallTelemetry"
                :disabled="saving"
                :aria-label="t('settings.pi.installTelemetry')"
                @update:model-value="update({ enableInstallTelemetry: $event })"
              />
            </CardRow>
          </CardList>
        </section>
      </div>
    </CollapsibleContent>
  </Collapsible>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue"

import { ChevronRightIcon } from "@components/icons/index.js"
import DefaultToolsRow from "@features/settings/components/DefaultToolsRow.vue"
import SettingReset from "@features/settings/components/SettingReset.vue"
import SettingTextField from "@features/settings/components/SettingTextField.vue"
import ThinkingBudgetsRow from "@features/settings/components/ThinkingBudgetsRow.vue"
import {
  buildAdvancedFields,
  createEmptyDrafts,
  resolveFieldCommit,
  syncAdvancedDrafts,
  type AdvancedDraftKey,
  type AdvancedFieldSpec,
} from "@features/settings/lib/pi-settings-advanced.js"
import { PI_SETTINGS_DEFAULTS as DEFAULTS } from "@features/settings/lib/pi-settings-view.js"
import { useI18n } from "@i18n/index.js"
import { CardList, CardRow } from "@pig/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { Switch } from "@pig/ui/switch"
import { OverflowTooltip } from "@pig/ui/tooltip"
import type { PiCodemodeMode, PiSettingsPatch, PiSettingsView } from "@/types/common-type.js"

const open = defineModel<boolean>("open", { required: true })
const props = defineProps<{
  settings: PiSettingsView
  saving: boolean
  update: (patch: PiSettingsPatch) => Promise<boolean>
}>()
const emit = defineEmits<{ expanded: [] }>()

const { t } = useI18n()
const drafts = reactive(createEmptyDrafts())
const errors = reactive<Partial<Record<AdvancedDraftKey, string>>>({})
const fields = computed(() => buildAdvancedFields(() => props.settings, t))

const codemodeOptions = computed<{ id: PiCodemodeMode; label: string }[]>(() => [
  { id: "on", label: t("settings.pi.codemodeOn") },
  { id: "only", label: t("settings.pi.codemodeOnly") },
])
const codemodeModeLabel = computed(
  () => codemodeOptions.value.find((option) => option.id === props.settings.codemode.mode)?.label,
)

watch(
  () => props.settings,
  (next) => {
    syncAdvancedDrafts(drafts, next)

    for (const key of Object.keys(errors) as AdvancedDraftKey[]) delete errors[key]
  },
  { immediate: true, deep: true },
)

function onDraft(key: AdvancedDraftKey, value: string) {
  drafts[key] = value
  delete errors[key]
}

async function commitField(field: AdvancedFieldSpec) {
  const result = resolveFieldCommit(field, drafts[field.key], t)

  if (!result.ok) {
    errors[field.key] = result.error
    return
  }

  if (result.normalized !== undefined) {
    drafts[field.key] = result.normalized
    return
  }

  if (result.patch) await props.update(result.patch)
}

async function resetField(field: AdvancedFieldSpec) {
  delete errors[field.key]

  if (field.isDefault()) {
    drafts[field.key] = field.currentText()
    return
  }

  await props.update(field.resetPatch())
}

function onCodemodeMode(value: string) {
  if (value === props.settings.codemode.mode) return
  void props.update({ codemode: { mode: value as PiCodemodeMode } })
}

function onOpenComplete(isOpen: boolean) {
  if (isOpen) emit("expanded")
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.advanced-fold {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.fold-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  align-self: flex-start;
  padding: var(--space-xs) var(--space-md);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-title);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-title--line-height);
  cursor: pointer;
}

.fold-trigger:hover,
.fold-trigger[aria-expanded="true"] {
  color: var(--fg);
}

.fold-trigger:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}

.fold-chevron {
  flex: none;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.fold-trigger:hover .fold-chevron,
.fold-trigger[aria-expanded="true"] .fold-chevron {
  color: var(--fg);
}

.fold-chevron[data-open] {
  transform: rotate(90deg);
}

.advanced-groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xl);
}

.sub-title {
  margin: 0;
  padding-inline: var(--space-md);
  color: var(--fg-secondary);
  font-size: var(--text-body);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-body--line-height);
}

.field-control {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-2xs);
}

.field-error {
  margin: 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

@media (max-width: 720px) {
  .field-control {
    align-items: flex-start;
    inline-size: 100%;
  }
}
</style>
