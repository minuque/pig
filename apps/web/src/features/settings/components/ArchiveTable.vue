<template>
  <div class="archive-table" role="table" :aria-label="t('settings.archive.title')">
    <div class="table-head" role="rowgroup">
      <div class="table-head-row table-grid" role="row">
        <span role="columnheader" class="col-check">
          <Checkbox
            :model-value="masterCheckState"
            :disabled="!hasSelectable"
            :aria-label="t('settings.archive.selectAll')"
            @update:model-value="emit('toggleSelectAll')"
          />
        </span>

        <span role="columnheader" class="col-session">{{ t("settings.archive.colSession") }}</span>
        <span role="columnheader" class="col-project">{{ t("settings.archive.colProject") }}</span>
        <span role="columnheader" class="col-model">{{ t("settings.archive.colModel") }}</span>
        <span role="columnheader" class="col-messages">
          {{ t("settings.archive.colMessages") }}
        </span>
        <span role="columnheader" class="col-time">{{ t("settings.archive.colTime") }}</span>
        <span role="columnheader" class="col-actions" aria-hidden="true" />
      </div>
    </div>

    <div v-bind="containerProps" class="table-body" role="rowgroup">
      <div v-bind="wrapperProps">
        <div
          v-for="{ data: row } in list"
          :key="row.id"
          role="row"
          class="archive-row table-grid"
          :data-selected="selectedIds.has(row.id) ? '' : undefined"
          :data-inspected="inspectedId === row.id ? '' : undefined"
          :data-disabled="row.running ? '' : undefined"
          @click="emit('inspect', row.id)"
        >
          <span role="cell" class="cell-check" @click.stop>
            <Checkbox
              :model-value="selectedIds.has(row.id)"
              :disabled="row.running"
              :aria-label="t('settings.archive.selectSession', { title: row.title })"
              @update:model-value="emit('toggleSelect', row.id)"
            />
          </span>

          <span role="rowheader" class="cell-session">
            <span class="cell-text row-title">{{ row.title }}</span>
            <StatusIndicator v-if="row.running" status="running" size="s" />
            <Badge v-else-if="row.errored" size="s" color="danger" variant="soft">
              {{ t("settings.archive.statusError") }}
            </Badge>
            <Badge v-else-if="row.settled" size="s" color="success" variant="soft">
              {{ t("settings.archive.statusSettled") }}
            </Badge>
            <Badge v-else-if="row.stale && !archived" size="s" color="neutral" variant="soft">
              {{ t("settings.archive.statusStale") }}
            </Badge>
          </span>

          <span role="cell" class="cell-inline">
            <span class="cell-text">{{ projectViewOf(row.cwd, projectByCwd).name }}</span>
          </span>

          <span role="cell" class="cell-inline muted">
            <VendorMark v-if="row.provider" :vendor="row.provider" :size="12" />
            <span v-if="row.model || row.provider" class="cell-text">
              {{ row.model || row.provider }}
            </span>
            <span v-else class="muted">—</span>
          </span>

          <span role="cell" class="col-messages numeric muted">{{ row.messageCount }}</span>

          <span role="cell" class="col-time muted tabular">
            {{
              formatRelativeAge(
                archived ? (row.archivedAt ?? row.lastActiveAt) : row.lastActiveAt,
                now,
                t,
              )
            }}
          </span>

          <span role="cell" class="cell-actions" @click.stop>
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
              color="neutral"
              class="action-delete"
              :disabled="row.running"
              :aria-label="t('settings.archive.deleteOne')"
              @click="emit('delete', row)"
            >
              <TrashIcon />
            </IconButton>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useVirtualList } from "@vueuse/core"
import { computed, nextTick, watch } from "vue"
import { ArchiveIcon, ArchiveRestoreIcon, TrashIcon } from "@components/icons/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import { Badge } from "@pig/ui/badge"
import { IconButton } from "@pig/ui/button"
import { Checkbox } from "@pig/ui/checkbox"
import { StatusIndicator } from "@pig/ui/status-indicator"
import {
  formatRelativeAge,
  projectViewOf,
  type ArchiveProjectView,
  type ArchiveSessionRow,
} from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

const ROW_HEIGHT = 40
const props = defineProps<{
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
const items = computed(() => [...props.rows])
const { list, containerProps, wrapperProps, scrollTo } = useVirtualList(items, {
  itemHeight: ROW_HEIGHT,
  overscan: 8,
})

watch(
  () => props.archived,
  async () => {
    await nextTick()
    scrollTo(0)
  },
)
</script>

<style scoped>
.archive-table {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  container-type: inline-size;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-card);
  background-color: var(--card-surface);
  background-clip: padding-box;
}

.table-grid {
  display: grid;
  grid-template-columns:
    2rem minmax(0, 1fr) minmax(6rem, 8.5rem) minmax(7rem, 10rem)
    4.25rem 4.75rem 4.25rem;
  column-gap: var(--space-sm);
  align-items: center;
  padding-inline: var(--space-sm);
}

.table-head {
  flex: none;
  overflow-y: auto;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
  border-block-end: var(--border-width) solid var(--border);
  background-color: var(--card-surface);
}

.table-head-row {
  height: var(--control-lg);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  white-space: nowrap;
}

.table-head-row > [role="columnheader"] {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@container (max-width: 560px) {
  .table-grid {
    grid-template-columns: 2rem minmax(0, 1fr) 4.25rem;
  }

  .table-grid > :nth-child(3),
  .table-grid > :nth-child(4),
  .table-grid > :nth-child(5),
  .table-grid > :nth-child(6) {
    display: none;
  }
}

.table-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.table-body:hover,
.table-body:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.archive-row {
  box-sizing: border-box;
  height: 40px;
  border-block-end: var(--border-width) solid var(--border-subtle);
  color: var(--fg);
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  cursor: pointer;
  transition: background-color var(--duration-fast) var(--ease-out);
}

@media (hover: hover) {
  .archive-row:hover {
    background-color: var(--bg-hover);
  }

  .cell-actions {
    opacity: 0;
    transition: opacity var(--duration-fast) var(--ease-out);
  }

  .archive-row:hover .cell-actions,
  .archive-row:focus-within .cell-actions,
  .archive-row[data-selected] .cell-actions,
  .archive-row[data-inspected] .cell-actions {
    opacity: 1;
  }
}

.archive-row[data-selected],
.archive-row[data-inspected] {
  background-color: var(--bg-selected);
}

.col-check,
.cell-check {
  display: flex;
  align-items: center;
  justify-content: center;
}

.col-messages {
  justify-self: end;
  padding-inline-end: var(--space-xs);
  text-align: end;
}

.col-time {
  justify-self: start;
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

.cell-session > :not(.row-title),
.cell-inline > :not(.cell-text) {
  flex-shrink: 0;
}

.muted {
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.numeric,
.tabular {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cell-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2xs);
}

.action-delete:hover,
.action-delete:focus-visible {
  color: var(--danger-text);
}

@media (prefers-reduced-motion: reduce) {
  .archive-row,
  .cell-actions {
    transition: none;
  }
}
</style>
