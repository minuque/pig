<template>
  <nav class="provider-rail" :aria-label="t('settings.models.providers')">
    <TextFieldRoot
      v-model="query"
      class="rail-search"
      size="s"
      :placeholder="t('settings.models.searchProviders')"
      :aria-label="t('settings.models.searchProviders')"
    >
      <TextFieldSlot side="left">
        <SearchIcon class="size-icon-sm" />
      </TextFieldSlot>
    </TextFieldRoot>

    <div class="rail-scroll">
      <section v-for="group in groups" :key="group.id" class="rail-group">
        <h3 class="rail-group-title">{{ t(`settings.models.group.${group.id}`) }}</h3>

        <button
          v-for="provider in group.providers"
          :key="provider.id"
          type="button"
          class="provider-row"
          :data-provider="provider.id"
          :data-active="provider.id === activeId ? '' : undefined"
          :aria-current="provider.id === activeId ? 'true' : undefined"
          @click="emit('select', provider.id)"
        >
          <VendorMark :vendor="provider.id" :name="provider.name" :size="16" />
          <span class="provider-name">{{ provider.name }}</span>

          <span v-if="provider.status.configured" class="provider-count">
            {{ provider.models.length }}
          </span>

          <StatusIndicator
            v-if="provider.status.configured"
            size="s"
            status="success"
            :aria-label="t('settings.models.status.connected')"
          />
        </button>
      </section>

      <p v-if="providers.length && !groups.length" class="rail-empty">
        {{ t("settings.models.noMatch", { query: query.trim() }) }}
      </p>
    </div>

    <div class="rail-foot">
      <Button
        type="button"
        size="s"
        variant="ghost"
        color="neutral"
        class="rail-add"
        :data-active="adding ? '' : undefined"
        @click="emit('add')"
      >
        <PlusIcon class="size-icon-sm" />
        {{ t("settings.models.addProvider") }}
      </Button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"

import { PlusIcon, SearchIcon } from "@components/icons/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import { groupProviders } from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import { Button } from "@pig/ui/button"
import { StatusIndicator } from "@pig/ui/status-indicator"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"
import type { ProviderView } from "@/types/common-type.js"

const props = defineProps<{
  providers: ProviderView[]
  activeId?: string | undefined
  adding?: boolean | undefined
}>()
const emit = defineEmits<{ select: [id: string]; add: [] }>()
const { t } = useI18n()
const query = ref("")
const groups = computed(() => groupProviders(props.providers, query.value))
</script>

<style scoped>
.provider-rail {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: var(--space-xs);
  padding: var(--space-xs);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-card);
  background: var(--bg-surface);
  background-clip: padding-box;
}

.rail-scroll {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.rail-scroll:hover,
.rail-scroll:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.rail-group + .rail-group {
  margin-block-start: var(--space-sm);
}

.rail-group-title {
  margin: 0;
  padding: var(--space-2xs) var(--space-xs);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-meta--line-height);
}

.provider-row {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
  height: var(--control-md);
  padding-inline: var(--space-xs);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--fg-secondary);
  font-size: var(--text-body);
  text-align: start;
  cursor: pointer;
}

.provider-row:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.provider-row[data-active] {
  background: var(--bg-selected);
  color: var(--fg);
}

.provider-row:focus-visible {
  outline: 2px solid var(--focus-color);
  outline-offset: -2px;
}

.provider-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.provider-count {
  flex: none;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.rail-empty {
  margin: 0;
  padding: var(--space-sm) var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.rail-foot {
  padding-block-start: var(--space-xs);
  border-block-start: var(--border-width) solid var(--border-subtle);
}

.rail-add {
  width: 100%;
  justify-content: flex-start;
}

.rail-add[data-active] {
  background: var(--bg-selected);
  color: var(--fg);
}
</style>
