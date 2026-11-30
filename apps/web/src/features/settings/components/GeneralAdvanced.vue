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
        <AdvancedSessionGroup :settings="settings" :saving="saving" :update="update" />

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.compactionGroup") }}</h3>

          <CardList>
            <CardRow id="setting-compaction-enabled" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ t("settings.pi.compactionEnabled") }}</h4>
                  <SettingReset
                    v-if="settings.compaction.enabled !== DEFAULTS.compaction.enabled"
                    @reset="update({ compaction: { enabled: null } })"
                  />
                </div>

                <p class="desc">{{ t("settings.pi.compactionEnabledHint") }}</p>
              </div>

              <Switch
                :model-value="settings.compaction.enabled"
                :disabled="saving"
                :aria-label="t('settings.pi.compactionEnabled')"
                @update:model-value="update({ compaction: { enabled: $event } })"
              />
            </CardRow>

            <AdvancedFieldRow
              v-for="field in fields.compaction"
              :key="field.key"
              :field="field"
              :model-value="drafts[field.key]"
              :error="errors[field.key]"
              :saving="saving"
              @update:model-value="onDraft(field.key, $event)"
              @commit="commitField(field)"
              @reset="resetField(field)"
            />
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.retryGroup") }}</h3>

          <CardList>
            <CardRow id="setting-transport" class="row">
              <div class="copy">
                <div class="title">
                  <h4 class="label">{{ t("settings.pi.transport") }}</h4>
                  <SettingReset
                    v-if="settings.transport !== DEFAULTS.transport"
                    @reset="update({ transport: null })"
                  />
                </div>

                <p class="desc">{{ t("settings.pi.transportHint") }}</p>
              </div>

              <Select
                :model-value="settings.transport"
                :disabled="saving"
                @update:model-value="onTransport"
              >
                <SelectTrigger class="setting-control" :aria-label="t('settings.pi.transport')">
                  <OverflowTooltip class="select-overflow" :text="transportLabel ?? ''" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem
                    v-for="option in transportOptions"
                    :key="option.id"
                    :value="option.id"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </CardRow>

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

            <AdvancedFieldRow
              v-for="field in fields.retry"
              :key="field.key"
              :field="field"
              :model-value="drafts[field.key]"
              :error="errors[field.key]"
              :saving="saving"
              @update:model-value="onDraft(field.key, $event)"
              @commit="commitField(field)"
              @reset="resetField(field)"
            />
          </CardList>
        </section>

        <section class="group">
          <h3 class="sub-title">{{ t("settings.pi.shellGroup") }}</h3>

          <CardList>
            <AdvancedFieldRow
              v-for="field in fields.shell"
              :key="field.key"
              :field="field"
              :model-value="drafts[field.key]"
              :error="errors[field.key]"
              :saving="saving"
              @update:model-value="onDraft(field.key, $event)"
              @commit="commitField(field)"
              @reset="resetField(field)"
            />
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

            <AdvancedFieldRow
              :field="fields.codemodeBudget"
              :model-value="drafts.codemodeBudget"
              :error="errors.codemodeBudget"
              :saving="saving"
              @update:model-value="onDraft('codemodeBudget', $event)"
              @commit="commitField(fields.codemodeBudget)"
              @reset="resetField(fields.codemodeBudget)"
            />
          </CardList>
        </section>
      </div>
    </CollapsibleContent>
  </Collapsible>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue"

import { ChevronRightIcon } from "@components/icons/index.js"
import AdvancedFieldRow from "@features/settings/components/AdvancedFieldRow.vue"
import AdvancedSessionGroup from "@features/settings/components/AdvancedSessionGroup.vue"
import DefaultToolsRow from "@features/settings/components/DefaultToolsRow.vue"
import SettingReset from "@features/settings/components/SettingReset.vue"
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
import type {
  PiCodemodeMode,
  PiSettingsPatch,
  PiSettingsView,
  PiTransport,
} from "@/types/common-type.js"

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

const transportOptions = computed<{ id: PiTransport; label: string }[]>(() => [
  { id: "auto", label: t("settings.pi.transportAuto") },
  { id: "sse", label: t("settings.pi.transportSse") },
  { id: "websocket", label: t("settings.pi.transportWebsocket") },
  { id: "websocket-cached", label: t("settings.pi.transportWebsocketCached") },
])
const transportLabel = computed(
  () => transportOptions.value.find((option) => option.id === props.settings.transport)?.label,
)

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

function onTransport(value: string) {
  if (value === props.settings.transport) return
  void props.update({ transport: value as PiTransport })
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
</style>
