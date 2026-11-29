<template>
  <CommandPalette
    v-model:query="query"
    :open="open"
    :title="t('nav.search')"
    filter="contains"
    @update:open="emit('update:open', $event)"
  >
    <CommandPaletteInput
      :placeholder="picking ? t('session.searchProjects') : t('nav.searchPlaceholder')"
      @keydown.backspace="onBackspace"
    />
    <CommandPaletteEmpty>
      {{
        picking
          ? t("session.noMatchingProjects", { query: query.trim() })
          : t("nav.searchEmpty", { query: query.trim() })
      }}
    </CommandPaletteEmpty>

    <CommandPaletteList>
      <template v-if="picking">
        <CommandPaletteItem
          v-for="project in projects"
          :key="project.path"
          :value="`project:${project.path}`"
          :label="project.name"
          :keywords="[project.path]"
          @select="create(project.path)"
        >
          <template #icon><ProjectIcon :path="project.path" class="size-icon-lg" /></template>
          <template #description>{{ project.path }}</template>

          <template #trailing>
            <span class="pin-slot" @click.stop @pointerdown.prevent>
              <Tooltip>
                <TooltipTrigger>
                  <template #render="{ props: part }">
                    <IconButton
                      v-bind="part"
                      class="pin-action"
                      :data-pinned="project.pinned || undefined"
                      type="button"
                      size="m"
                      variant="ghost"
                      color="neutral"
                      tabindex="-1"
                      :aria-label="pinLabel(project)"
                      @click="togglePinned(project.path)"
                    >
                      <PinIcon />
                    </IconButton>
                  </template>
                </TooltipTrigger>

                <TooltipContent>{{ pinLabel(project) }}</TooltipContent>
              </Tooltip>
            </span>
          </template>
        </CommandPaletteItem>
      </template>

      <template v-else>
        <CommandPaletteItem
          v-for="row in rows"
          :key="row.id"
          :value="row.id"
          :label="row.title"
          :keywords="row.cwd ? [workspaceName(row.cwd)] : []"
          @select="activate(row.id)"
        >
          <template #icon><MessageSquareIcon class="size-icon-lg" /></template>
          <template v-if="row.cwd" #description>
            <span class="row-project">
              <ProjectIcon class="row-project-icon" :path="row.cwd" fallback="monogram" />
              {{ workspaceName(row.cwd) }}
              <Badge v-if="row.archived" class="row-archived" variant="soft" color="neutral">
                {{ t("session.archived") }}
              </Badge>
            </span>
          </template>

          <template #trailing>
            <span class="row-time">{{ row.time }}</span>
          </template>
        </CommandPaletteItem>
      </template>
    </CommandPaletteList>
  </CommandPalette>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue"
import type { SessionMetadata } from "@/types/common-type.js"
import { useI18n } from "@i18n/index.js"
import ProjectIcon from "@features/session-nav/components/ProjectIcon.vue"
import { archivedSessionIds } from "@client/session-archives.js"
import { filterSessionsForSearch } from "@features/session-nav/lib/session-list.js"
import { formatRelativeTime, workspaceName } from "@features/session-nav/lib/format.js"
import type { SessionGroup } from "@features/session-nav/type.js"
import { useProjectPrefs } from "@features/session-nav/hooks/use-project-prefs.js"
import { orderPinnedFirst } from "@features/session-nav/lib/project-prefs.js"
import { Badge } from "@pig/ui/badge"
import { IconButton } from "@pig/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import {
  CommandPalette,
  CommandPaletteEmpty,
  CommandPaletteInput,
  CommandPaletteItem,
  CommandPaletteList,
} from "@pig/ui/command-palette"
import { MessageSquareIcon, PinIcon } from "@components/icons/index.js"

const props = defineProps<{
  open: boolean
  sessions: readonly SessionMetadata[]
  groups: readonly SessionGroup[]
}>()
const emit = defineEmits<{
  "update:open": [open: boolean]
  open: [id: string]
  create: [cwd: string]
}>()
const picking = defineModel<boolean>("picking", { default: false })
const { t } = useI18n()
const { prefs, isPinned, togglePinned } = useProjectPrefs()
const query = shallowRef("")
const rows = computed(() =>
  filterSessionsForSearch(props.sessions, query.value)
    .slice(0, 50)
    .map((session) => ({
      id: session.id,
      title: session.sessionName?.trim() || t("session.untitled"),
      cwd: session.cwd,
      archived: archivedSessionIds.value.has(session.id),
      time: formatRelativeTime(session.updatedAt ?? session.createdAt),
    })),
)
const projects = computed(() =>
  orderPinnedFirst(props.groups, prefs.value.pinned).map((group) => ({
    path: group.canonicalPath,
    name: workspaceName(group.canonicalPath),
    pinned: isPinned(group.canonicalPath),
  })),
)

function pinLabel(project: { name: string; pinned: boolean }) {
  return project.pinned
    ? t("session.unpinProject", { name: project.name })
    : t("session.pinProject", { name: project.name })
}

watch(
  () => props.open,
  (open) => {
    if (open) return
    query.value = ""
    picking.value = false
  },
)

function onBackspace() {
  if (picking.value && !query.value) picking.value = false
}

function close() {
  emit("update:open", false)
}

function activate(id: string) {
  close()
  emit("open", id)
}

function create(cwd: string) {
  close()
  emit("create", cwd)
}
</script>

<style scoped>
.pin-slot {
  display: flex;
}

.pin-action:not([data-pinned]) {
  visibility: hidden;
}

[data-slot="command-item"]:is(:hover, [data-highlighted]) .pin-action {
  visibility: visible;
}

.row-project {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
}

.row-archived {
  padding: 0 var(--space-2xs);
  font-size: calc(var(--text-meta) - 1px);
  line-height: var(--text-meta--line-height);
}

.row-project-icon {
  flex: none;
  inline-size: var(--icon-md);
  block-size: var(--icon-md);
}

.row-project-icon[data-tone] {
  justify-content: center;
  padding: 0;
  border-radius: var(--radius-min);
  font-size: calc(var(--text-body) - 6px);
  font-weight: var(--font-weight-bold);
  line-height: 1;
}

.row-time {
  min-width: 3rem;
  flex: none;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  text-align: end;
}
</style>
