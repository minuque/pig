<template>
  <div class="archive-toolbar">
    <Card size="s" class="toolbar-main">
      <TabsRoot :model-value="tab" @update:model-value="onTabChange">
        <TabsList variant="segmented" size="m">
          <TabsTrigger value="inbox">
            <span>{{ t("settings.archive.tabInbox") }}</span>
            <span class="tab-count tabular">{{ inboxCount }}</span>
          </TabsTrigger>

          <TabsTrigger value="archived">
            <span>{{ t("settings.archive.tabArchived") }}</span>
            <span class="tab-count tabular">{{ archivedCount }}</span>
          </TabsTrigger>
        </TabsList>
      </TabsRoot>

      <div class="toolbar-filters">
        <Select
          :model-value="projectFilter"
          :items="projectItems"
          @update:model-value="onProjectFilterChange"
        >
          <SelectTrigger class="project-select" :aria-label="t('settings.archive.allProjects')">
            <span class="project-select-label">{{ activeProjectLabel }}</span>
          </SelectTrigger>

          <SelectContent>
            <SelectInput :placeholder="t('session.searchProjects')" />
            <SelectEmpty v-slot="{ state }">
              {{ t("session.noMatchingProjects", { query: state.query.trim() }) }}
            </SelectEmpty>

            <SelectList v-slot="{ state }">
              <SelectItem
                v-for="item in state.items as { value: string; label: string }[]"
                :key="item.value"
                :value="item.value"
                :label="item.label"
              >
                <SelectItemText>{{ item.label }}</SelectItemText>
              </SelectItem>
            </SelectList>
          </SelectContent>
        </Select>

        <TextFieldRoot
          v-model="query"
          size="m"
          class="search-input"
          :placeholder="t('settings.archive.searchPlaceholder')"
          :aria-label="t('settings.archive.searchPlaceholder')"
        >
          <TextFieldSlot>
            <SearchIcon class="size-icon" />
          </TextFieldSlot>

          <TextFieldSlot v-if="query" side="right">
            <IconButton
              size="s"
              variant="ghost"
              color="neutral"
              :aria-label="t('settings.clearSearch')"
              @click="clearQuery"
            >
              <XIcon />
            </IconButton>
          </TextFieldSlot>
        </TextFieldRoot>
      </div>
    </Card>

    <div class="toolbar-row">
      <div v-if="selectedCount > 0" class="bulk-bar">
        <span class="bulk-count tabular">
          {{ t("settings.archive.selectedCount", { count: selectedCount }) }}
        </span>

        <div class="bulk-actions">
          <Button size="s" variant="solid" @click="emit('batchPrimary')">
            {{
              tab === "inbox"
                ? t("settings.archive.batchArchive")
                : t("settings.archive.batchUnarchive")
            }}
          </Button>

          <Button size="s" variant="outline" color="danger" @click="emit('batchDelete')">
            {{ t("settings.archive.batchDelete") }}
          </Button>

          <Button size="s" variant="ghost" @click="emit('clearSelection')">
            {{ t("settings.archive.clearSelection") }}
          </Button>
        </div>
      </div>

      <div v-else-if="tab === 'inbox' && quickRules.length > 0" class="quick-rules">
        <Button
          v-for="item in quickRules"
          :key="item.rule"
          variant="outline"
          size="s"
          class="quick-chip"
          :data-active="item.active ? '' : undefined"
          @click="emit('toggleQuickRule', item.rule)"
        >
          {{ item.label }}
        </Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { SearchIcon, XIcon } from "@components/icons/index.js"
import { Button, IconButton } from "@pig/ui/button"
import { Card } from "@pig/ui/card"
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectItemText,
  SelectList,
  SelectTrigger,
} from "@pig/ui/select"
import { TabsList, TabsRoot, TabsTrigger } from "@pig/ui/tabs"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"
import { ALL_PROJECTS, type QuickRuleChip } from "@features/settings/hooks/use-archive-pane.js"
import type {
  ArchiveProjectView,
  ArchiveQuickRule,
  ArchiveTab,
} from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

const props = defineProps<{
  tab: ArchiveTab
  inboxCount: number
  archivedCount: number
  projectOptions: readonly ArchiveProjectView[]
  selectedCount: number
  quickRules: readonly QuickRuleChip[]
}>()
const projectFilter = defineModel<string>("projectFilter", { required: true })
const query = defineModel<string>("query", { required: true })
const emit = defineEmits<{
  changeTab: [tab: ArchiveTab]
  batchPrimary: []
  batchDelete: []
  clearSelection: []
  toggleQuickRule: [rule: ArchiveQuickRule]
}>()
const { t } = useI18n()
const projectItems = computed(() => [
  { value: ALL_PROJECTS, label: t("settings.archive.allProjects") },
  ...props.projectOptions.map((option) => ({
    value: option.cwd,
    label: option.name,
    keywords: [option.cwd],
  })),
])
const activeProjectLabel = computed(() => {
  if (projectFilter.value === ALL_PROJECTS) return t("settings.archive.allProjects")
  return (
    props.projectOptions.find((option) => option.cwd === projectFilter.value)?.name ??
    t("settings.archive.allProjects")
  )
})

function onTabChange(next: string | number): void {
  if (next === "inbox" || next === "archived") emit("changeTab", next)
}

function onProjectFilterChange(value: unknown): void {
  projectFilter.value = typeof value === "string" && value ? value : ALL_PROJECTS
}

function clearQuery(): void {
  query.value = ""
}
</script>

<style scoped>
.archive-toolbar {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.toolbar-main,
.toolbar-filters,
.bulk-bar,
.quick-rules {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
}

.tab-count {
  min-inline-size: 2ch;
  margin-inline-start: var(--space-2xs);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  text-align: end;
}

.toolbar-row {
  display: flex;
  align-items: center;
  min-block-size: var(--control-md);
}

.toolbar-filters {
  flex: 1;
  min-width: 15rem;
}

.bulk-bar {
  justify-content: space-between;
  min-height: var(--control-sm);
}

.bulk-count {
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
}

.bulk-actions {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.project-select {
  min-width: 8.5rem;
  max-width: 13rem;
}

.project-select-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-input {
  flex: 1;
  min-width: 9rem;
}

.quick-chip {
  color: var(--fg-secondary);
}

.quick-chip:hover {
  color: var(--fg);
}

.quick-chip[data-active] {
  border-color: var(--accent-text);
  background-color: var(--bg-selected);
  color: var(--fg);
}

.tabular {
  font-variant-numeric: tabular-nums;
}
</style>
