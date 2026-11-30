<template>
  <div class="identity">
    <Tooltip v-if="editable">
      <TooltipTrigger>
        <template #render="{ props: part }">
          <button
            v-bind="part"
            type="button"
            class="slot is-button"
            :aria-label="t('session.projectIcon')"
            @click="emit('edit')"
          >
            <component :is="icon" :path="row.path" fallback="monogram" />
          </button>
        </template>
      </TooltipTrigger>

      <TooltipContent>{{ t("session.projectIcon") }}</TooltipContent>
    </Tooltip>

    <span v-else class="slot">
      <component :is="icon" :path="row.path" fallback="monogram" />
    </span>

    <div class="copy">
      <h3 class="label">{{ row.name }}</h3>
      <p class="desc path">{{ row.path }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue"
import type { WorkspaceRow } from "@features/settings/lib/workspaces-view.js"
import { useI18n } from "@i18n/index.js"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineProps<{ row: WorkspaceRow; icon: Component; editable?: boolean }>()
const emit = defineEmits<{ edit: [] }>()
const { t } = useI18n()
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.identity {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
}

.slot {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  inline-size: var(--control-md);
  block-size: var(--control-md);
}

.slot.is-button {
  border-radius: var(--radius-control);
  transition: background-color var(--duration-fast) var(--ease-out);
}

.slot.is-button:hover {
  background: var(--bg-hover);
}

.slot > :deep(svg) {
  inline-size: var(--icon-lg);
  block-size: var(--icon-lg);
}

.slot > :deep(.project-monogram) {
  inline-size: calc(var(--icon-lg) * 1.25);
  block-size: calc(var(--icon-lg) * 1.25);
}

.path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
