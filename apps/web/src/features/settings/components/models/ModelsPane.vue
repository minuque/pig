<template>
  <section class="pane">
    <p v-if="loading && !providers.length" class="pane-state">
      {{ t("settings.models.loading") }}
    </p>

    <EmptyState
      v-else-if="error && !providers.length"
      :title="t('settings.models.loadFailedTitle')"
      :description="t('settings.models.loadFailedBody')"
    >
      <template #art><HairlineArt figure="plug" /></template>
      <template #actions><RetryButton :action="refresh" /></template>
    </EmptyState>

    <div v-else class="models-shell">
      <ProviderDefaultBar
        :providers="providers"
        :default-model="defaultModel"
        @update="onDefaultModel"
      />

      <div class="split">
        <ProviderRail
          :providers="providers"
          :active-id="creating ? undefined : selected?.id"
          :adding="creating"
          @select="onSelect"
          @add="startCreate"
        />

        <div class="inspector">
          <p v-if="error" class="pane-error">{{ error }}</p>

          <CustomProviderForm v-if="creating" @saved="onCreated" @cancel="creating = false" />

          <CustomProviderForm
            v-else-if="selected && selected.kind === 'custom' && editing === selected.id"
            :key="selected.id"
            :provider="selected"
            @saved="onSaved"
            @deleted="onDeleted"
            @cancel="editing = undefined"
          />

          <ProviderDetail
            v-else-if="selected"
            :key="selected.id"
            :provider="selected"
            :editable="selected.kind === 'custom'"
            :refresh-models="reloadModels"
            @changed="onChanged"
            @edit="editing = selected.id"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue"

import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import { errorMessage } from "@client/http.js"
import CustomProviderForm from "@features/settings/components/models/CustomProviderForm.vue"
import ProviderDefaultBar from "@features/settings/components/models/ProviderDefaultBar.vue"
import ProviderDetail from "@features/settings/components/models/ProviderDetail.vue"
import ProviderRail from "@features/settings/components/models/ProviderRail.vue"
import { useProviders } from "@features/settings/hooks/use-providers.js"
import { useI18n } from "@i18n/index.js"
import { EmptyState } from "@pig/ui/empty-state"
import { toastStatus } from "@pig/ui/toast"
import type { DefaultModelPatch } from "@/types/common-type.js"

const props = defineProps<{ refreshModels?: (() => Promise<void>) | undefined }>()
const {
  providers,
  defaultModel,
  loading,
  error,
  selected,
  select,
  refresh,
  refreshCatalog,
  updateDefaultModel,
} = useProviders()
const { t } = useI18n()
const creating = ref(false)
const editing = ref<string>()

function onSelect(id: string) {
  creating.value = false
  editing.value = undefined
  select(id)
}

function startCreate() {
  editing.value = undefined
  creating.value = true
}

async function onDefaultModel(patch: DefaultModelPatch) {
  try {
    await updateDefaultModel(patch)
    await props.refreshModels?.()
  } catch (cause) {
    toastStatus(errorMessage(cause), { tone: "error" })
  }
}

async function reloadModels() {
  await refreshCatalog()
  await props.refreshModels?.()
}

async function onChanged() {
  await refresh()
  await props.refreshModels?.()
}

async function onCreated(id: string) {
  creating.value = false
  select(id)
  await refresh()
  await props.refreshModels?.()
}

async function onSaved() {
  editing.value = undefined
  await refresh()
  await props.refreshModels?.()
}

async function onDeleted() {
  select(undefined)
  await refresh()
  await props.refreshModels?.()
}
</script>

<style scoped>
.pane,
.models-shell {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
}

.models-shell {
  gap: var(--space-md);
}

.split {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: 14rem minmax(0, 1fr);
  gap: var(--space-md);
}

.inspector {
  display: flex;
  min-height: 0;
  flex-direction: column;
  overflow-y: auto;
  padding-inline-end: var(--space-2xs);
  padding-block-end: var(--space-lg);
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.inspector:hover,
.inspector:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.pane-state {
  margin: 0;
  padding-block: var(--space-xl);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-align: center;
}

.pane-error {
  margin: var(--space-sm) 0 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
}

@media (max-width: 720px) {
  .split {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 14rem) minmax(0, 1fr);
  }
}
</style>
