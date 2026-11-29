<template>
  <CardList>
    <p v-if="error" class="list-error">{{ error }}</p>

    <CardRow v-for="model in models" :key="model.id" bleed class="model-card">
      <Collapsible :open="expanded === model.id" @update:open="toggle(model.id)">
        <div class="model-row">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button v-bind="part" type="button" class="model-toggle">
                <VendorMark
                  class="model-icon"
                  :vendor="provider.id"
                  :name="provider.name"
                  :size="16"
                />

                <span class="model-copy">
                  <span class="model-name">{{ model.name }}</span>
                  <span class="model-meta">{{ modelMeta(model) }}</span>
                </span>
              </button>
            </template>
          </CollapsibleTrigger>

          <span
            v-if="results[model.id]"
            class="model-test"
            :data-state="results[model.id]?.ok ? 'ok' : 'error'"
            :title="results[model.id]?.text"
          >
            {{ results[model.id]?.text }}
          </span>

          <IconButton
            type="button"
            size="s"
            variant="ghost"
            color="neutral"
            class="model-action"
            :loading="testing.has(model.id)"
            :disabled="!model.enabled"
            :aria-label="t('settings.models.testModel')"
            @click.stop="runTest(model)"
          >
            <PlayIcon />
          </IconButton>

          <Switch
            :model-value="model.enabled"
            size="s"
            :disabled="busy === model.id"
            :aria-label="t('settings.models.modelEnabled', { name: model.name })"
            @update:model-value="toggleEnabled(model, $event)"
          />

          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                type="button"
                size="s"
                variant="ghost"
                color="neutral"
                class="chevron-button"
                :aria-label="t('settings.models.expandModel')"
              >
                <ChevronRightIcon
                  class="chevron"
                  :data-open="expanded === model.id ? '' : undefined"
                />
              </IconButton>
            </template>
          </CollapsibleTrigger>
        </div>

        <CollapsibleContent>
          <ModelParamsForm
            :key="model.id"
            :provider-id="provider.id"
            :model="model"
            @saved="emit('changed')"
          />
        </CollapsibleContent>
      </Collapsible>
    </CardRow>
  </CardList>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue"

import { ChevronRightIcon, PlayIcon } from "@components/icons/index.js"
import { IconButton } from "@pig/ui/button"
import { Switch } from "@pig/ui/switch"
import VendorMark from "@components/icons/VendorMark.vue"
import ModelParamsForm from "@features/settings/components/models/ModelParamsForm.vue"
import { errorMessage } from "@client/http.js"
import { setModelEnabled, testProvider } from "@client/platform.js"
import { modelMeta } from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import type { ProviderModelView, ProviderView } from "@/types/common-type.js"
import type { ModelTestResult } from "@/types/provider-type.js"
import { CardList, CardRow } from "@pig/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"

const props = defineProps<{ provider: ProviderView; models: ProviderModelView[] }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const expanded = ref<string>()
const busy = ref<string>()
const error = ref<string>()
const testing = reactive(new Set<string>())
const results = reactive<Record<string, ModelTestResult>>({})

function toggle(modelId: string) {
  expanded.value = expanded.value === modelId ? undefined : modelId
}

async function runTest(model: ProviderModelView) {
  testing.add(model.id)
  delete results[model.id]

  try {
    const result = await testProvider(props.provider.id, model.id)

    results[model.id] = result.ok
      ? {
          ok: true,
          text: t("settings.models.testModelOk", { model: model.name, ms: result.latencyMs ?? 0 }),
        }
      : { ok: false, text: result.message ?? t("common.error") }
  } catch (cause) {
    results[model.id] = { ok: false, text: errorMessage(cause) }
  } finally {
    testing.delete(model.id)
  }
}

async function toggleEnabled(model: ProviderModelView, enabled: boolean) {
  busy.value = model.id
  error.value = undefined

  try {
    await setModelEnabled(props.provider.id, model.id, enabled)
    emit("changed")
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    busy.value = undefined
  }
}
</script>

<style scoped>
.model-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  height: 52px;
  padding-inline: var(--card-padding);
}

.model-toggle {
  display: flex;
  min-width: 0;
  flex: 1;
  align-items: center;
  gap: var(--space-sm);
  text-align: start;
}

.model-icon {
  flex: none;
}

.model-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: baseline;
  gap: var(--space-xs);
}

.model-name {
  flex: 0 1 auto;
  min-width: 5rem;
  overflow: hidden;
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-meta {
  flex: 0 2 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-test {
  min-width: 0;
  max-width: 16rem;
  overflow: hidden;
  color: var(--success-text);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-test[data-state="error"] {
  color: var(--danger-text);
}

.model-action {
  color: var(--fg-secondary);
}

.model-action:hover {
  color: var(--fg);
}

.model-row:hover {
  background: var(--bg-hover);
}

.chevron {
  inline-size: 13px;
  block-size: 13px;
  transition: transform var(--duration-fast) var(--ease-out);
}

.chevron[data-open] {
  transform: rotate(90deg);
}

.list-error {
  margin: 0;
  padding: var(--space-xs) var(--space-sm);
  color: var(--danger-text);
  font-size: var(--text-meta);
}
</style>
