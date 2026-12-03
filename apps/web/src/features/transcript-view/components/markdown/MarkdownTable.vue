<template>
  <div ref="root" class="md-table">
    <div class="md-table-pin">
      <ControlBackdrop class="md-table-tools">
        <Tooltip>
          <TooltipTrigger>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                type="button"
                size="s"
                variant="ghost"
                color="neutral"
                class="md-table-zoom"
                :aria-label="previewLabel"
                @click.stop="openPreview"
              >
                <Maximize2Icon class="size-icon" />
              </IconButton>
            </template>
          </TooltipTrigger>

          <TooltipContent>{{ previewLabel }}</TooltipContent>
        </Tooltip>
      </ControlBackdrop>
    </div>

    <TableRoot variant="surface" size="s" class="md-table-root"><slot /></TableRoot>

    <PreviewDialog
      v-model:open="previewOpen"
      class="md-table-dialog"
      :title="previewTitle"
      :meta="previewMeta"
    >
      <TableRoot variant="ghost" size="m" class="md-table-root is-preview"><slot /></TableRoot>
    </PreviewDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { TableRoot } from "@pig/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { Maximize2Icon } from "@components/icons/index.js"
import ControlBackdrop from "@features/transcript-view/components/ControlBackdrop.vue"
import PreviewDialog from "@features/preview/index.vue"
import { headingBefore } from "@features/transcript-view/lib/nearest-heading.js"

const { t } = useI18n()
const previewOpen = ref(false)
const previewLabel = computed(() => t("transcript.tablePreview"))
const root = useTemplateRef("root")
const previewTitle = ref("")
const previewMeta = ref("")

function openPreview() {
  const table = root.value?.querySelector("table")
  previewTitle.value = headingBefore(root.value) ?? t("transcript.table")
  previewMeta.value = table
    ? t("transcript.tableSize", {
        rows: table.tBodies[0]?.rows.length ?? 0,
        cols: table.rows[0]?.cells.length ?? 0,
      })
    : ""
  previewOpen.value = true
}
</script>

<style scoped>
.md-table {
  position: relative;
  min-width: 0;
}

.md-table-root :deep([data-slot="table-element"]) {
  font-size: inherit;
  line-height: inherit;
}

.md-table-root :deep([data-slot="table-cell"]) {
  max-width: 24em;
  overflow-wrap: break-word;
}

.md-table-root.is-preview :deep([data-slot="table-cell"]) {
  max-width: none;
}

.md-table-root:not(.is-preview) {
  overflow: clip;
}

.md-table-root :deep([data-slot="table-scroll"]) {
  overflow: auto clip;
}

.md-table-root :deep([data-slot="table-header"] [data-slot="table-cell"]) {
  position: sticky;
  z-index: var(--z-raise);
  top: 0;
  box-shadow: inset 0 calc(-1 * var(--border-width)) 0 var(--border);
}

.md-table-root.is-preview :deep([data-slot="table-header"] [data-slot="table-cell"]) {
  background-color: var(--bg);
}

.md-table-pin {
  position: sticky;
  z-index: calc(var(--z-raise) + 1);
  top: 0;
  height: 0;
}

.md-table-pin .md-table-tools {
  --card-background-color: var(--bg-surface);

  position: absolute;
  top: var(--border-width);
  inset-inline-end: var(--border-width);
  padding: var(--space-2xs);
  border-start-end-radius: calc(var(--radius-card) - var(--border-width));
  border-end-end-radius: 0;
}

.md-table-zoom {
  color: var(--fg-secondary);
}

.md-table-zoom:hover {
  color: var(--fg);
}

.md-table-root:not(.is-preview)
  :deep([data-slot="table-cell"][data-kind="column-header"]:last-child) {
  padding-inline-end: var(--control-sm);
}
</style>

<style>
.md-table-dialog[data-slot="dialog-content"] {
  width: fit-content;
  min-width: min(88vw, var(--dialog-width-sm));
  max-width: min(88vw, var(--dialog-width-lg));
  max-height: min(85vh, var(--dialog-height-lg));
}
</style>
