<template>
  <div ref="root" class="md-table">
    <TableRoot ref="inlineTable" variant="surface" size="s" class="md-table-root">
      <slot />
    </TableRoot>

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

    <PreviewDialog
      v-model:open="previewOpen"
      class="md-table-dialog"
      :title="previewTitle"
      :meta="previewMeta"
    >
      <TableRoot ref="previewTable" variant="ghost" size="m" class="md-table-root is-preview">
        <slot />
      </TableRoot>
    </PreviewDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef, type ComponentPublicInstance } from "vue"
import { useResizeObserver } from "@vueuse/core"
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
const inlineTable = useTemplateRef<ComponentPublicInstance>("inlineTable")
const previewTable = useTemplateRef<ComponentPublicInstance>("previewTable")

function tableHead(table: ComponentPublicInstance | null): HTMLElement | null {
  const element = table?.$el as HTMLElement | undefined
  return element?.querySelector<HTMLElement>('[data-slot="table-header"]') ?? null
}

function reserveHead([entry]: readonly ResizeObserverEntry[]) {
  const scroller = entry?.target.closest<HTMLElement>('[data-slot="table-scroll"]')
  scroller?.style.setProperty("--table-head", `${entry?.borderBoxSize[0]?.blockSize ?? 0}px`)
}

useResizeObserver(() => tableHead(inlineTable.value), reserveHead)
useResizeObserver(() => tableHead(previewTable.value), reserveHead)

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

.md-table-root :deep([data-slot="table-scroll"]) {
  overflow: auto;
  scrollbar-width: auto;
  scrollbar-color: auto;
}

.md-table-root:not(.is-preview) :deep([data-slot="table-scroll"]) {
  max-block-size: 60vh;
}

.md-table-root :deep([data-slot="table-scroll"])::-webkit-scrollbar {
  width: var(--space-sm);
  height: var(--space-sm);
}

.md-table-root :deep([data-slot="table-scroll"])::-webkit-scrollbar-track {
  margin-top: var(--table-head, 0);
  background: transparent;
}

.md-table-root :deep([data-slot="table-scroll"])::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: var(--radius-pill);
  background: var(--scrollbar-thumb) padding-box;
}

.md-table-root :deep([data-slot="table-scroll"])::-webkit-scrollbar-corner {
  background: transparent;
}

.md-table-root :deep([data-slot="table-header"] [data-slot="table-cell"]) {
  position: sticky;
  z-index: var(--z-raise);
  top: 0;
  box-shadow: inset 0 calc(-1 * var(--border-width)) 0 var(--border);
}

.md-table-root.is-preview {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.md-table-root.is-preview :deep([data-slot="table-scroll"]) {
  flex: 1;
  min-height: 0;
}

.md-table-root.is-preview :deep([data-slot="table-header"] [data-slot="table-cell"]) {
  background-color: var(--bg);
}

.md-table .md-table-tools {
  --card-background-color: var(--bg-surface);

  position: absolute;
  z-index: var(--z-raise);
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
