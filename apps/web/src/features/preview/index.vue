<template>
  <Dialog v-model:open="open">
    <DialogContent v-bind="$attrs" class="preview-dialog">
      <header class="preview-header">
        <DialogTitle class="preview-title">
          <OverflowTooltip class="preview-name" :text="title" />
          <span v-if="meta" class="preview-meta">{{ meta }}</span>
        </DialogTitle>

        <slot name="actions" />
      </header>

      <div class="preview-body">
        <slot />
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Dialog, DialogContent, DialogTitle } from "@pig/ui/dialog"
import { OverflowTooltip } from "@pig/ui/tooltip"

defineOptions({ inheritAttrs: false })

defineProps<{ title: string; meta?: string | undefined }>()
const open = defineModel<boolean>("open", { default: false })
</script>

<style scoped>
.preview-header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-2xl);
  height: var(--icon-md);
  padding-inline-end: calc(var(--icon-md) + var(--space-md));
}

.preview-title {
  display: flex;
  flex: 1;
  align-items: baseline;
  min-width: 0;
  gap: var(--space-xs);
  margin: 0;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
}

.preview-name {
  min-width: 0;
  overflow: hidden;
  font-weight: var(--font-weight-semibold);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-meta {
  flex-shrink: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-normal);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.preview-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}
</style>

<style>
.preview-dialog[data-slot="dialog-content"] {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  overflow: hidden;
}
</style>
