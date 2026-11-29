<template>
  <div class="archive-pane">
    <ArchiveToolbar
      v-model:project-filter="projectFilter"
      v-model:query="query"
      :tab="tab"
      :inbox-count="inboxCount"
      :archived-count="archivedCount"
      :project-options="projectOptions"
      :selected-count="selectedCount"
      :quick-rules="visibleQuickRules"
      @change-tab="setTab"
      @toggle-quick-rule="toggleQuickRule"
      @batch-primary="runBatchPrimary"
      @batch-delete="requestDeleteBatch"
      @clear-selection="clearSelection"
    />

    <ArchiveTable
      v-if="filteredRows.length > 0"
      :rows="filteredRows"
      :archived="tab === 'archived'"
      :selected-ids="selectedIds"
      :inspected-id="inspectedRow?.id"
      :project-by-cwd="projectByCwd"
      :now="now"
      :has-selectable="selectableVisibleIds.length > 0"
      :master-check-state="masterCheckState"
      @inspect="inspectRow"
      @toggle-select="toggleSelectOne"
      @toggle-select-all="toggleSelectAll"
      @archive="archiveOne"
      @unarchive="unarchiveOne"
      @delete="requestDeleteOne"
    />

    <EmptyState
      v-else
      :live="emptyState.filtered"
      :title="emptyState.title"
      :description="emptyState.description"
    >
      <template #art>
        <HairlineArt
          :figure="emptyState.filtered ? 'query' : tab === 'inbox' ? 'basket' : 'drawer'"
        />
      </template>

      <template v-if="emptyState.filtered" #actions>
        <Button variant="secondary" color="neutral" @click="clearFilters">
          {{ t("common.clearFilters") }}
        </Button>
      </template>
    </EmptyState>

    <ArchiveDetailSheet
      :row="inspectedRow"
      :archived="tab === 'archived'"
      :project-by-cwd="projectByCwd"
      :exporting-format="exportingFormat"
      @close="closeInspect"
      @open="openSession"
      @export="onExport"
      @archive="archiveOne"
      @unarchive="unarchiveOne"
      @delete="requestDeleteOne"
    />

    <AlertDialog v-model:open="deleteDialogOpen">
      <AlertDialogContent class="delete-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>{{ deleteDialogTitle }}</AlertDialogTitle>
          <AlertDialogDescription>{{ deleteDialogDescription }}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="confirmDelete">
            {{ t("settings.archive.deleteConfirmAction") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<script setup lang="ts">
import HairlineArt from "@components/empty/HairlineArt.vue"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@pig/ui/alert-dialog"
import { Button } from "@pig/ui/button"
import { EmptyState } from "@pig/ui/empty-state"
import ArchiveDetailSheet from "@features/settings/components/ArchiveDetailSheet.vue"
import ArchiveTable from "@features/settings/components/ArchiveTable.vue"
import ArchiveToolbar from "@features/settings/components/ArchiveToolbar.vue"
import {
  useArchivePane,
  type ArchiveExportFormat,
} from "@features/settings/hooks/use-archive-pane.js"
import type { ArchiveController } from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

const props = defineProps<{
  controller: ArchiveController
}>()
const { t } = useI18n()
const {
  tab,
  projectFilter,
  query,
  now,
  selectedIds,
  inboxCount,
  archivedCount,
  filteredRows,
  projectByCwd,
  inspectedRow,
  exportingFormat,
  projectOptions,
  selectableVisibleIds,
  selectedCount,
  masterCheckState,
  visibleQuickRules,
  emptyState,
  clearFilters,
  deleteDialogOpen,
  deleteDialogTitle,
  deleteDialogDescription,
  setTab,
  clearSelection,
  toggleSelectAll,
  toggleSelectOne,
  toggleQuickRule,
  archiveIds,
  unarchiveIds,
  runBatchPrimary,
  requestDeleteOne,
  requestDeleteBatch,
  confirmDelete,
  inspectRow,
  closeInspect,
  openSession,
  exportSession,
} = useArchivePane(() => props.controller)

function archiveOne(id: string): void {
  void archiveIds([id])
}

function unarchiveOne(id: string): void {
  void unarchiveIds([id])
}

function onExport(id: string, format: ArchiveExportFormat): void {
  void exportSession(id, format)
}
</script>

<style scoped>
.archive-pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  gap: var(--space-md);
}

@media (min-width: 640px) {
  .delete-dialog {
    max-inline-size: 28rem;
  }
}
</style>
