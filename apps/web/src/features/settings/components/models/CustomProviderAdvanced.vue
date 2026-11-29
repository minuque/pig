<template>
  <section class="detail-sec">
    <h3 class="sec-title">{{ t("settings.models.advanced") }}</h3>

    <div class="form-grid">
      <Field class="field">
        <FieldLabel class="field-label">
          {{ t("settings.models.thinkingFormat") }}
          <SettingTip :text="t('settings.models.thinkingFormatTip')" />
        </FieldLabel>

        <Select size="s" :model-value="draft.thinkingFormat || AUTO" @update:model-value="onFormat">
          <SelectTrigger class="full-select" :aria-label="t('settings.models.thinkingFormat')" />

          <SelectContent>
            <SelectItem :value="AUTO">{{ t("settings.models.thinkingFormatDefault") }}</SelectItem>

            <SelectItem v-for="format in THINKING_FORMATS" :key="format" :value="format">
              {{ format }}
            </SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <Field class="field field-inline">
        <FieldLabel class="field-label">
          {{ t("settings.models.authHeader") }}
          <SettingTip :text="t('settings.models.authHeaderTip')" />
        </FieldLabel>

        <Switch v-model="draft.authHeader" size="s" />
      </Field>
    </div>

    <div class="header-head">
      <span class="field-label">
        {{ t("settings.models.headers") }}
        <SettingTip :text="t('settings.models.headersTip')" />
      </span>

      <Button type="button" size="s" variant="ghost" color="accent" @click="addHeader">
        + {{ t("settings.models.addHeader") }}
      </Button>
    </div>

    <div v-for="(row, index) in draft.headers" :key="index" class="header-line">
      <TextFieldRoot
        v-model="row.key"
        size="s"
        class="field-input"
        :placeholder="t('settings.models.headerKey')"
        :aria-label="t('settings.models.headerKey')"
      />

      <TextFieldRoot
        v-model="row.value"
        size="s"
        class="field-input"
        :placeholder="t('settings.models.headerValue')"
        :aria-label="t('settings.models.headerValue')"
      />

      <IconButton
        type="button"
        size="s"
        variant="ghost"
        color="neutral"
        class="remove-header"
        :aria-label="t('settings.models.removeParam')"
        @click="draft.headers.splice(index, 1)"
      >
        <TrashIcon class="size-icon-sm" />
      </IconButton>
    </div>
  </section>
</template>

<script setup lang="ts">
import { TrashIcon } from "@components/icons/index.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import { THINKING_FORMATS, type CustomProviderDraft } from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import { Button, IconButton } from "@pig/ui/button"
import { Field, FieldLabel } from "@pig/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { Switch } from "@pig/ui/switch"
import { TextFieldRoot } from "@pig/ui/text-field"

const draft = defineModel<CustomProviderDraft>({ required: true })
const { t } = useI18n()
const AUTO = "auto"

function onFormat(value: unknown) {
  draft.value.thinkingFormat = value === AUTO ? "" : String(value)
}

function addHeader() {
  draft.value.headers.push({ key: "", value: "" })
}
</script>

<style scoped>
.detail-sec {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding-block-start: var(--space-md);
}

.sec-title {
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-body);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-body--line-height);
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-sm);
}

.header-line {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-xs);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  align-self: end;
  height: var(--control-sm);
}

.field-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.field-input {
  font-size: var(--text-meta);
}

.full-select {
  width: 100%;
}

.header-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}

.remove-header {
  color: var(--fg-secondary);
}

.remove-header:hover,
.remove-header:focus-visible {
  color: var(--danger-text);
}

@media (max-width: 560px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
