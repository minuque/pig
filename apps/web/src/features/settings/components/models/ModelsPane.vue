<template>
  <section class="pane">
    <div
      v-if="loading && !providers.length"
      class="split"
      aria-busy="true"
      :aria-label="t('settings.models.loading')"
    >
      <div class="rail-skeleton" aria-hidden="true">
        <Skeleton loading width="100%" height="2rem" />
        <Skeleton v-for="n in 6" :key="n" loading width="100%" height="2.25rem" />
      </div>

      <div class="inspector-skeleton" aria-hidden="true">
        <Skeleton loading width="10rem" height="2rem" />
        <Skeleton loading width="100%" height="5rem" />
        <Skeleton loading width="100%" height="10rem" />
      </div>
    </div>

    <EmptyState
      v-else-if="error && !providers.length"
      :title="t('settings.models.loadFailedTitle')"
      :description="t('settings.models.loadFailedBody')"
    >
      <template #art><HairlineArt figure="plug" /></template>
      <template #actions><RetryButton :action="refresh" /></template>
    </EmptyState>

    <div v-else class="split">
      <ProviderRail
        :providers="providers"
        :active-id="creating ? undefined : selected?.id"
        :adding="creating"
        @select="onSelect"
        @add="startCreate"
      />

      <div class="inspector">
        <div v-if="error" class="pane-banners">
          <Banner color="danger" variant="surface" size="s" class="pane-error">
            <div class="pane-error-body">
              <span>{{ error }}</span>
              <RetryButton size="s" :action="refresh" />
            </div>
          </Banner>
        </div>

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
          :compaction-defaults="compactionDefaults"
          :editable="selected.kind === 'custom'"
          :refresh-models="reloadModels"
          @changed="onChanged"
          @edit="editing = selected.id"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue"

import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import CustomProviderForm from "@features/settings/components/models/CustomProviderForm.vue"
import ProviderDetail from "@features/settings/components/models/ProviderDetail.vue"
import ProviderRail from "@features/settings/components/models/ProviderRail.vue"
import { useProviders } from "@features/settings/hooks/use-providers.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { EmptyState } from "@pig/ui/empty-state"
import { Skeleton } from "@pig/ui/skeleton"

const props = defineProps<{ refreshModels?: (() => Promise<void>) | undefined }>()
const { providers, compactionDefaults, loading, error, selected, select, refresh, refreshCatalog } =
  useProviders()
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
.pane {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
}

.split {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: 14rem minmax(0, 1fr);
  gap: var(--space-md);
}

.inspector {
  position: relative;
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

.rail-skeleton,
.inspector-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.pane-banners {
  position: absolute;
  inset-block-start: var(--space-xs);
  inset-inline: 0 var(--space-2xs);
  z-index: var(--z-sticky);
  pointer-events: none;
}

.pane-error {
  margin: 0;
  pointer-events: auto;
  box-shadow: var(--float-shadow);
}

.pane-error-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}

@media (max-width: 720px) {
  .split {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 14rem) minmax(0, 1fr);
  }
}
</style>
