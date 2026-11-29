<template>
  <Drawer :open="row !== null" side="right" @update:open="onOpenChange">
    <DrawerContent v-if="shown" :backdrop="false" class="archive-sheet" initial-focus="content">
      <header class="sheet-head">
        <div class="sheet-heading">
          <DrawerTitle class="sheet-title">{{ shown.title }}</DrawerTitle>
          <DrawerDescription class="sheet-description">
            {{ t("settings.archive.sessionDetail") }}
          </DrawerDescription>
        </div>

        <span v-if="shown.running" class="running-chip">
          <StatusIndicator status="running" size="s" />
          <span>{{ t("settings.archive.statusRunning") }}</span>
        </span>
        <Badge v-else-if="shown.errored" size="s" color="danger" variant="soft">
          {{ t("settings.archive.statusError") }}
        </Badge>
        <Badge v-else-if="shown.settled" size="s" color="success" variant="soft">
          {{ t("settings.archive.statusSettled") }}
        </Badge>

        <DrawerClose>
          <template #render="{ props: part }">
            <IconButton
              v-bind="part"
              size="s"
              variant="ghost"
              color="neutral"
              :aria-label="t('settings.archive.sheetClose')"
            >
              <XIcon />
            </IconButton>
          </template>
        </DrawerClose>
      </header>

      <div class="sheet-body">
        <dl class="sheet-meta">
          <dt>{{ t("settings.archive.colProject") }}</dt>
          <dd>
            <span>{{ project.name }}</span>
            <span v-if="shown.cwd" class="meta-path">{{ shown.cwd }}</span>
          </dd>

          <dt>{{ t("settings.archive.colModel") }}</dt>
          <dd>
            <span v-if="shown.provider || shown.model" class="meta-inline">
              <VendorMark v-if="shown.provider" :vendor="shown.provider" :size="12" />
              <span>{{ [shown.provider, shown.model].filter(Boolean).join("/") }}</span>
            </span>
            <span v-else class="muted">—</span>
          </dd>

          <dt>{{ t("settings.archive.colMessages") }}</dt>
          <dd class="tabular">{{ shown.messageCount }}</dd>

          <dt>{{ t("settings.archive.createdAt") }}</dt>
          <dd class="tabular">{{ formatTime(shown.createdAt) }}</dd>

          <dt>{{ t("settings.archive.lastActiveAt") }}</dt>
          <dd class="tabular">{{ formatTime(shown.lastActiveAt) }}</dd>

          <template v-if="shown.archivedAt !== undefined">
            <dt>{{ t("settings.archive.archivedAt") }}</dt>
            <dd class="tabular">{{ formatTime(shown.archivedAt) }}</dd>
          </template>
        </dl>

        <section class="sheet-preview">
          <h3 class="preview-label">{{ t("settings.archive.firstMessage") }}</h3>
          <p v-if="shown.firstMessage" class="preview-text">{{ shown.firstMessage }}</p>
          <p v-else class="preview-text muted">{{ t("settings.archive.noFirstMessage") }}</p>
        </section>

        <section class="sheet-export">
          <Button
            size="s"
            variant="outline"
            color="neutral"
            :loading="exportingFormat === 'html'"
            :disabled="exportingFormat !== null"
            @click="emit('export', shown.id, 'html')"
          >
            <DownloadIcon />
            {{ t("settings.archive.exportHtml") }}
          </Button>

          <Button
            size="s"
            variant="outline"
            color="neutral"
            :loading="exportingFormat === 'jsonl'"
            :disabled="exportingFormat !== null"
            @click="emit('export', shown.id, 'jsonl')"
          >
            <DownloadIcon />
            {{ t("settings.archive.exportJsonl") }}
          </Button>
        </section>
      </div>

      <footer class="sheet-actions">
        <Button size="s" @click="emit('open', shown.id)">
          <ArrowUpRightIcon />
          {{ t("settings.archive.openSession") }}
        </Button>

        <span class="sheet-actions-end">
          <SettingTip v-if="shown.running" :text="t('settings.archive.runningTip')" />

          <Button
            size="s"
            variant="outline"
            color="neutral"
            :disabled="shown.running"
            @click="archived ? emit('unarchive', shown.id) : emit('archive', shown.id)"
          >
            <ArchiveRestoreIcon v-if="archived" />
            <ArchiveIcon v-else />
            {{
              archived ? t("settings.archive.restoreAction") : t("settings.archive.archiveAction")
            }}
          </Button>

          <Button
            size="s"
            variant="outline"
            color="danger"
            :disabled="shown.running"
            @click="emit('delete', shown)"
          >
            <TrashIcon />
            {{ t("settings.archive.deleteOne") }}
          </Button>
        </span>
      </footer>
    </DrawerContent>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue"
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowUpRightIcon,
  DownloadIcon,
  TrashIcon,
  XIcon,
} from "@components/icons/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import { Badge } from "@pig/ui/badge"
import { Button, IconButton } from "@pig/ui/button"
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@pig/ui/drawer"
import { StatusIndicator } from "@pig/ui/status-indicator"
import SettingTip from "@features/settings/components/SettingTip.vue"
import type { ArchiveExportFormat } from "@features/settings/hooks/use-archive-pane.js"
import {
  fallbackProjectView,
  projectViewOf,
  type ArchiveProjectView,
  type ArchiveSessionRow,
} from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

const props = defineProps<{
  row: ArchiveSessionRow | null
  archived: boolean
  projectByCwd: ReadonlyMap<string, ArchiveProjectView>
  exportingFormat: ArchiveExportFormat | null
}>()
const emit = defineEmits<{
  close: []
  open: [id: string]
  export: [id: string, format: ArchiveExportFormat]
  archive: [id: string]
  unarchive: [id: string]
  delete: [row: ArchiveSessionRow]
}>()
const { t, locale } = useI18n()
const shown = shallowRef<ArchiveSessionRow | null>(props.row)
const project = computed(() =>
  shown.value ? projectViewOf(shown.value.cwd, props.projectByCwd) : fallbackProjectView(""),
)

watch(
  () => props.row,
  (row) => {
    if (row) shown.value = row
  },
)
const timeFormat = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
)

function formatTime(ts: number): string {
  return timeFormat.value.format(ts)
}

function onOpenChange(open: boolean): void {
  if (!open) emit("close")
}
</script>

<style scoped>
.sheet-head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-sm);
}

.sheet-heading {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-2xs);
  min-width: 0;
}

.sheet-title {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: var(--text-title);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-title--line-height);
}

.sheet-description {
  margin: 0;
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.running-chip {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: var(--space-2xs);
  color: var(--info-text);
  font-size: var(--text-meta);
}

.sheet-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-md);
  min-height: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.sheet-body:hover,
.sheet-body:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.sheet-meta {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: var(--space-xs) var(--space-md);
  margin: 0;
  font-size: var(--text-body);
}

.sheet-meta dt {
  color: var(--fg-muted);
}

.sheet-meta dd {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  min-width: 0;
  margin: 0;
}

.meta-inline {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  min-width: 0;
  overflow-wrap: anywhere;
}

.meta-path {
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  overflow-wrap: anywhere;
}

.sheet-preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.preview-label {
  margin: 0;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
}

.preview-text {
  margin: 0;
  padding: var(--space-sm);
  border: var(--border-width) solid var(--border-subtle);
  border-radius: var(--radius-control);
  background-color: var(--bg-surface);
  background-clip: padding-box;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.sheet-export {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}

.muted {
  color: var(--fg-muted);
}

.tabular {
  font-variant-numeric: tabular-nums;
}

.sheet-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  padding-block-start: var(--space-md);
  border-block-start: var(--border-width) solid var(--border-subtle);
}

.sheet-actions-end {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  margin-inline-start: auto;
}
</style>

<style>
.archive-sheet[data-slot="drawer-content"] {
  inline-size: min(92vw, 28rem);
  padding: var(--space-lg);
  gap: var(--space-md);
  border-inline-start: var(--border-width) solid var(--border);
  background-clip: padding-box;
}
</style>
