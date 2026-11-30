<template>
  <section class="pane">
    <section class="group">
      <div class="group-head">
        <h2 class="group-title">{{ t("settings.workspaces.title") }}</h2>

        <Button
          type="button"
          size="s"
          variant="secondary"
          color="neutral"
          :loading="controller.addingWorkspace.value"
          @click="controller.addWorkspace()"
        >
          <FolderPlusIcon class="size-icon" />
          {{ t("settings.workspaces.add") }}
        </Button>
      </div>

      <EmptyState
        v-if="!shown.length"
        :title="t('settings.workspaces.emptyTitle')"
        :description="t('settings.workspaces.emptyBody')"
      >
        <template #art><HairlineArt figure="drawer" /></template>
      </EmptyState>

      <CardList v-else>
        <CardRow v-for="row in shown" :key="row.path" class="row">
          <WorkspaceIdentity
            :row="row"
            :icon="controller.projectIcon"
            editable
            @edit="iconPath = row.path"
          />

          <div class="actions">
            <span class="count">{{ t("settings.workspaces.sessions", { count: row.count }) }}</span>

            <Tooltip v-for="action in actionsOf(row)" :key="action.id">
              <TooltipTrigger>
                <template #render="{ props: part }">
                  <IconButton
                    v-bind="part"
                    type="button"
                    size="m"
                    variant="ghost"
                    color="neutral"
                    :class="{ 'is-danger': action.id === 'delete' }"
                    :aria-label="action.label"
                    :aria-pressed="action.pressed"
                    @click="action.run()"
                  >
                    <component :is="action.icon" class="size-icon" />
                  </IconButton>
                </template>
              </TooltipTrigger>

              <TooltipContent>{{ action.label }}</TooltipContent>
            </Tooltip>
          </div>
        </CardRow>
      </CardList>
    </section>

    <section v-if="hidden.length" class="group">
      <h2 class="group-title">{{ t("settings.workspaces.hiddenGroup") }}</h2>

      <CardList>
        <CardRow v-for="row in hidden" :key="row.path" class="row">
          <WorkspaceIdentity :row="row" :icon="controller.projectIcon" />

          <div class="actions">
            <span class="count">{{ t("settings.workspaces.sessions", { count: row.count }) }}</span>

            <Button
              type="button"
              size="s"
              variant="secondary"
              color="neutral"
              @click="controller.restoreWorkspace(row.path)"
            >
              {{ t("settings.workspaces.restore") }}
            </Button>
          </div>
        </CardRow>
      </CardList>
    </section>

    <component :is="controller.projectIconDialog" :path="iconPath" @close="iconPath = undefined" />

    <WorkspaceDeleteDialog :row="deleting" @close="deleting = undefined" @confirm="onDelete" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref, type Component } from "vue"
import HairlineArt from "@components/empty/HairlineArt.vue"
import { FolderOpenIcon, FolderPlusIcon, PinIcon, TrashIcon } from "@components/icons/index.js"
import WorkspaceDeleteDialog from "@features/settings/components/WorkspaceDeleteDialog.vue"
import WorkspaceIdentity from "@features/settings/components/WorkspaceIdentity.vue"
import type { WorkspaceRow, WorkspacesController } from "@features/settings/lib/workspaces-view.js"
import { useI18n } from "@i18n/index.js"
import { Button, IconButton } from "@pig/ui/button"
import { CardList, CardRow } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { toastStatus } from "@pig/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

interface RowAction {
  id: string
  label: string
  icon: Component
  pressed?: boolean | undefined
  run(): void
}

const props = defineProps<{ controller: WorkspacesController }>()
const { t } = useI18n()
const openPath = typeof window === "undefined" ? undefined : window.pigDesktop?.openPath
const deleting = ref<WorkspaceRow>()
const iconPath = ref<string>()

const shown = computed(() => props.controller.workspaceRows.value.filter((row) => !row.hidden))
const hidden = computed(() => props.controller.workspaceRows.value.filter((row) => row.hidden))

function actionsOf(row: WorkspaceRow): RowAction[] {
  const name = row.name
  return [
    {
      id: "pin",
      label: row.pinned ? t("session.unpinProject", { name }) : t("session.pinProject", { name }),
      icon: PinIcon,
      pressed: row.pinned,
      run: () => props.controller.toggleProjectPinned(row.path),
    },
    ...(openPath
      ? [
          {
            id: "open",
            label: t("settings.workspaces.open"),
            icon: FolderOpenIcon,
            run: () => void reveal(row.path),
          },
        ]
      : []),
    {
      id: "delete",
      label: t("settings.workspaces.delete"),
      icon: TrashIcon,
      run: () => (deleting.value = row),
    },
  ]
}

async function reveal(path: string) {
  if (!(await openPath?.(path))) toastStatus(t("settings.workspaces.openFailed"), { tone: "error" })
}

function onDelete(withSessions: boolean) {
  const row = deleting.value
  deleting.value = undefined

  if (row) void props.controller.deleteWorkspace(row.path, withSessions)
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
}

.count {
  margin-inline-end: var(--space-xs);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

[aria-pressed="true"] {
  color: var(--accent-text);
}

.is-danger:hover {
  background: var(--danger-subtle);
  color: var(--danger-text);
}
</style>
