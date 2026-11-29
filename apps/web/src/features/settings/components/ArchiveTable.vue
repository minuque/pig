<template>
  <TableRoot variant="surface" size="s" class="archive-table">
    <TableHeader>
      <TableRow>
        <TableCell kind="column-header" class="col-check">
          <Checkbox
            :model-value="masterCheckState"
            :disabled="!hasSelectable"
            :aria-label="t('settings.archive.selectAll')"
            @update:model-value="emit('toggleSelectAll')"
          />
        </TableCell>

        <TableCell kind="column-header" class="col-session">
          {{ t("settings.archive.colSession") }}
        </TableCell>

        <TableCell kind="column-header" class="col-project">
          {{ t("settings.archive.colProject") }}
        </TableCell>

        <TableCell kind="column-header" class="col-model">
          {{ t("settings.archive.colModel") }}
        </TableCell>

        <TableCell kind="column-header" class="col-messages">
          {{ t("settings.archive.colMessages") }}
        </TableCell>

        <TableCell kind="column-header" class="col-time">
          {{ t("settings.archive.colTime") }}
        </TableCell>

        <TableCell kind="column-header" class="col-actions" />
      </TableRow>
    </TableHeader>

    <TableBody>
      <TableRow
        v-for="row in rows"
        :key="row.id"
        class="archive-row"
        :data-selected="selectedIds.has(row.id) ? '' : undefined"
        :data-inspected="inspectedId === row.id ? '' : undefined"
        :data-disabled="row.running ? '' : undefined"
        @click="emit('inspect', row.id)"
      >
        <TableCell @click.stop>
          <Checkbox
            :model-value="selectedIds.has(row.id)"
            :disabled="row.running"
            :aria-label="t('settings.archive.selectSession', { title: row.title })"
            @update:model-value="emit('toggleSelect', row.id)"
          />
        </TableCell>

        <TableCell kind="row-header">
          <div class="cell-session">
            <span class="cell-text row-title">{{ row.title }}</span>
            <StatusIndicator v-if="row.running" status="running" size="s" />
            <Badge v-else-if="row.errored" color="danger" variant="soft">
              {{ t("settings.archive.statusError") }}
            </Badge>
            <Badge v-else-if="row.settled" color="success" variant="soft">
              {{ t("settings.archive.statusSettled") }}
            </Badge>
            <Badge v-else-if="row.stale && !archived" color="neutral" variant="soft">
              {{ t("settings.archive.statusStale") }}
            </Badge>
          </div>
        </TableCell>

        <TableCell>
          <div class="cell-inline">
            <ArchiveProjectMark :project="projectViewOf(row.cwd, projectByCwd)" />
            <span class="cell-text">{{ projectViewOf(row.cwd, projectByCwd).name }}</span>
          </div>
        </TableCell>

        <TableCell>
          <div v-if="row.model || row.provider" class="cell-inline muted">
            <VendorMark v-if="row.provider" :vendor="row.provider" :size="12" />
            <span class="cell-text">{{ row.model || row.provider }}</span>
          </div>
          <span v-else class="muted">—</span>
        </TableCell>

        <TableCell class="numeric muted">{{ row.messageCount }}</TableCell>

        <TableCell class="muted tabular">
          {{
            formatRelativeAge(
              archived ? (row.archivedAt ?? row.lastActiveAt) : row.lastActiveAt,
              now,
              t,
            )
          }}
        </TableCell>

        <TableCell @click.stop>
          <div class="cell-actions">
            <IconButton
              size="s"
              variant="ghost"
              color="neutral"
              :disabled="row.running"
              :aria-label="archived ? t('session.unarchive') : t('session.archive')"
              @click="archived ? emit('unarchive', row.id) : emit('archive', row.id)"
            >
              <ArchiveRestoreIcon v-if="archived" />
              <ArchiveIcon v-else />
            </IconButton>

            <IconButton
              size="s"
              variant="ghost"
              color="danger"
              :disabled="row.running"
              :aria-label="t('settings.archive.deleteOne')"
              @click="emit('delete', row)"
            >
              <TrashIcon />
            </IconButton>
          </div>
        </TableCell>
      </TableRow>
    </TableBody>
  </TableRoot>
</template>

<script setup lang="ts">
import { ArchiveIcon, ArchiveRestoreIcon, TrashIcon } from "@components/icons/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import { Badge } from "@pig/ui/badge"
import { IconButton } from "@pig/ui/button"
import { Checkbox } from "@pig/ui/checkbox"
import { StatusIndicator } from "@pig/ui/status-indicator"
import { TableBody, TableCell, TableHeader, TableRoot, TableRow } from "@pig/ui/table"
import ArchiveProjectMark from "@features/settings/components/ArchiveProjectMark.vue"
import {
  formatRelativeAge,
  projectViewOf,
  type ArchiveProjectView,
  type ArchiveSessionRow,
} from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

defineProps<{
  rows: readonly ArchiveSessionRow[]
  archived: boolean
  selectedIds: ReadonlySet<string>
  inspectedId: string | undefined
  projectByCwd: ReadonlyMap<string, ArchiveProjectView>
  now: number
  hasSelectable: boolean
  masterCheckState: boolean | "indeterminate"
}>()
const emit = defineEmits<{
  inspect: [id: string]
  toggleSelect: [id: string]
  toggleSelectAll: []
  archive: [id: string]
  unarchive: [id: string]
  delete: [row: ArchiveSessionRow]
}>()
const { t } = useI18n()
</script>

<style scoped>
.archive-table {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.archive-table :deep([data-slot="table-scroll"]) {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.archive-table :deep([data-slot="table-element"]) {
  table-layout: fixed;
}

.archive-table :deep([data-slot="table-header"] [data-slot="table-cell"]) {
  position: sticky;
  top: 0;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}

.col-check {
  width: 2.5rem;
}

.col-project {
  width: 22%;
}

.col-model {
  width: 20%;
}

.col-messages {
  width: 4.5rem;
  text-align: end;
}

.col-time {
  width: 6.5rem;
}

.col-actions {
  width: 4.75rem;
}

.archive-row {
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out);
}

@media (hover: hover) {
  .archive-row:hover {
    background-color: var(--bg-hover);
  }
}

.archive-row[data-selected],
.archive-row[data-inspected] {
  background-color: var(--bg-selected);
}

.cell-session,
.cell-inline {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  min-width: 0;
}

.cell-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-title {
  font-weight: var(--font-weight-medium);
}

.cell-session > :not(.row-title) {
  flex-shrink: 0;
}

.cell-inline > :not(.cell-text) {
  flex-shrink: 0;
}

.muted {
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.numeric {
  text-align: end;
}

.tabular,
.numeric {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cell-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2xs);
}

@media (prefers-reduced-motion: reduce) {
  .archive-row {
    transition: none;
  }
}
</style>
