<template>
  <div ref="root" class="md-table">
    <SplitTable size="s" class="md-table-frame">
      <slot />

      <template #overlay>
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

            <TooltipContent :aria-label="previewLabel">{{ previewLabel }}</TooltipContent>
          </Tooltip>
        </ControlBackdrop>
      </template>
    </SplitTable>

    <PreviewDialog
      v-model:open="previewOpen"
      class="md-table-dialog"
      :title="previewTitle"
      :meta="previewMeta"
    >
      <SplitTable size="m" class="md-table-preview"><slot /></SplitTable>
    </PreviewDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from "vue"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { Maximize2Icon } from "@components/icons/index.js"
import ControlBackdrop from "@features/transcript-view/components/ControlBackdrop.vue"
import SplitTable from "@features/transcript-view/components/markdown/SplitTable.vue"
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

.md-table-frame {
  overflow: clip;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-card);
  background-color: var(--card-surface);
}

.md-table-frame :deep([data-slot="table-cell"]) {
  max-width: 24em;
  overflow-wrap: break-word;
}

.md-table-frame :deep(.split-table-head) {
  background-color: var(--bg-surface);
}

.md-table-frame :deep(.split-table-head [data-slot="table-cell"]) {
  border-block-end: 0;
}

.md-table-frame :deep(.split-table-body [data-slot="table-scroll"]) {
  max-height: 60svh;
}

.md-table-frame :deep([data-slot="table-cell"][data-kind="column-header"]:last-child) {
  padding-inline-end: var(--control-sm);
}

.md-table-preview {
  flex: 1;
}

.md-table .md-table-tools {
  --card-background-color: var(--bg-surface);

  position: absolute;
  z-index: var(--z-raise);
  top: 0;
  inset-inline-end: 0;
  padding: var(--space-2xs);
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}

.md-table-zoom {
  color: var(--fg-secondary);
}

.md-table-zoom:hover {
  color: var(--fg);
}
</style>

<style>
.md-table-dialog[data-slot="dialog-content"] {
  width: fit-content;
  min-width: min(88vw, var(--dialog-width-sm));
  max-width: min(88vw, var(--dialog-width-lg));
  max-height: min(85svh, var(--dialog-height-lg));
}
</style>
