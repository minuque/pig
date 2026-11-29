<template>
  <CommandPalette
    v-model:query="query"
    :open="open"
    :title="t('nav.search')"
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
      <CommandPaletteGroup v-if="picking">
        <CommandPaletteGroupLabel>{{ t("nav.newSessionIn") }}</CommandPaletteGroupLabel>

        <CommandPaletteItem
          v-for="project in projects"
          :key="project.path"
          :value="`project:${project.path}`"
          @select="create(project.path)"
        >
          <template #icon><ProjectIcon :path="project.path" class="size-icon-lg" /></template>
          {{ project.name }}
          <template #description>{{ project.path }}</template>
        </CommandPaletteItem>
      </CommandPaletteGroup>

      <template v-else>
        <CommandPaletteGroup v-if="actions.length">
          <CommandPaletteGroupLabel>{{ t("nav.actions") }}</CommandPaletteGroupLabel>

          <CommandPaletteItem
            v-for="action in actions"
            :key="action.id"
            :value="action.id"
            @select="action.run"
          >
            <template #icon><component :is="action.icon" class="size-icon-lg" /></template>
            {{ action.title }}
          </CommandPaletteItem>
        </CommandPaletteGroup>

        <CommandPaletteGroup v-if="rows.length">
          <CommandPaletteGroupLabel>{{ t("session.title") }}</CommandPaletteGroupLabel>

          <CommandPaletteItem
            v-for="row in rows"
            :key="row.id"
            :value="row.id"
            @select="activate(row.id)"
          >
            <template #icon><MessageSquareIcon class="size-icon-lg" /></template>
            {{ row.title }}
            <template v-if="row.project" #description>{{ row.project }}</template>

            <template #trailing>
              <span class="row-time">{{ row.time }}</span>
            </template>
          </CommandPaletteItem>
        </CommandPaletteGroup>
      </template>
    </CommandPaletteList>
  </CommandPalette>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue"
import type { SessionMetadata } from "@/types/common-type.js"
import { useI18n } from "@i18n/index.js"
import ProjectIcon from "@features/session-nav/components/ProjectIcon.vue"
import {
  filterSessionsForSearch,
  sortSessionsForSidebar,
} from "@features/session-nav/lib/session-list.js"
import { formatRelativeTime, workspaceName } from "@features/session-nav/lib/format.js"
import type { SessionGroup } from "@features/session-nav/type.js"
import {
  CommandPalette,
  CommandPaletteEmpty,
  CommandPaletteGroup,
  CommandPaletteGroupLabel,
  CommandPaletteInput,
  CommandPaletteItem,
  CommandPaletteList,
} from "@pig/ui/command-palette"
import {
  FolderPlusIcon,
  MessageCirclePlusIcon,
  MessageSquareIcon,
} from "@components/icons/index.js"

const props = defineProps<{
  open: boolean
  sessions: readonly SessionMetadata[]
  groups: readonly SessionGroup[]
  currentCwd: string | undefined
}>()
const emit = defineEmits<{
  "update:open": [open: boolean]
  open: [id: string]
  create: [cwd: string]
  addProject: []
}>()
const picking = defineModel<boolean>("picking", { default: false })
const { t } = useI18n()
const query = shallowRef("")
const needle = computed(() => query.value.trim().toLowerCase())
const rows = computed(() => {
  const filtered = filterSessionsForSearch(props.sessions, query.value)
  return sortSessionsForSidebar(filtered)
    .slice(0, 50)
    .map((session) => ({
      id: session.id,
      title: session.sessionName?.trim() || t("session.untitled"),
      project: session.cwd ? workspaceName(session.cwd) : undefined,
      time: formatRelativeTime(session.updatedAt ?? session.createdAt),
    }))
})
const actions = computed(() => {
  const current = props.currentCwd
  const all = [
    ...(current
      ? [
          {
            id: "action:new-session",
            icon: MessageCirclePlusIcon,
            title: t("nav.newSessionInProject", { project: workspaceName(current) }),
            run: () => create(current),
          },
        ]
      : []),
    {
      id: "action:new-session-in",
      icon: MessageCirclePlusIcon,
      title: t("nav.newSessionIn"),
      run: startPicking,
    },
    {
      id: "action:add-folder",
      icon: FolderPlusIcon,
      title: t("session.addFolder"),
      run: addProject,
    },
  ]
  return all.filter((action) => action.title.toLowerCase().includes(needle.value))
})
const projects = computed(() =>
  props.groups
    .map((group) => ({ path: group.canonicalPath, name: workspaceName(group.canonicalPath) }))
    .filter((project) => project.path.toLowerCase().includes(needle.value)),
)

watch(
  () => props.open,
  (open) => {
    if (open) return
    query.value = ""
    picking.value = false
  },
)

function startPicking() {
  query.value = ""
  picking.value = true
}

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

function addProject() {
  close()
  emit("addProject")
}
</script>

<style scoped>
.row-time {
  min-width: 3rem;
  flex: none;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  text-align: end;
}
</style>
