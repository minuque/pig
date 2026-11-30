<template>
  <div class="identity">
    <span class="slot">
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

defineProps<{ row: WorkspaceRow; icon: Component }>()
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

.slot > :deep(svg) {
  inline-size: var(--icon-lg);
  block-size: var(--icon-lg);
}

.path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
