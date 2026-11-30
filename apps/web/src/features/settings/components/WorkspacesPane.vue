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
        v-if="!rows.length"
        :title="t('settings.workspaces.emptyTitle')"
        :description="t('settings.workspaces.emptyBody')"
      >
        <template #art><HairlineArt figure="drawer" /></template>
      </EmptyState>

      <CardList v-else>
        <CardRow v-for="row in rows" :key="row.path" class="row">
          <div class="dir">
            <component
              :is="controller.projectIcon"
              class="dir-icon"
              :path="row.path"
              fallback="monogram"
            />

            <div class="copy">
              <h3 class="label">{{ row.name }}</h3>
              <p class="desc dir-path">{{ row.path }}</p>
            </div>
          </div>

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
  </section>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue"
import HairlineArt from "@components/empty/HairlineArt.vue"
import {
  FolderOpenIcon,
  FolderPlusIcon,
  PinIcon,
  PinOffIcon,
  TrashIcon,
} from "@components/icons/index.js"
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

const rows = computed(() => props.controller.workspaceRows.value)

function actionsOf(row: WorkspaceRow): RowAction[] {
  const name = row.name
  const actions: RowAction[] = [
    {
      id: "pin",
      label: row.pinned ? t("session.unpinProject", { name }) : t("session.pinProject", { name }),
      icon: row.pinned ? PinOffIcon : PinIcon,
      pressed: row.pinned,
      run: () => props.controller.toggleProjectPinned(row.path),
    },
  ]

  if (openPath) {
    actions.push({
      id: "open",
      label: t("settings.workspaces.open"),
      icon: FolderOpenIcon,
      run: () => void reveal(row.path),
    })
  }

  if (row.removable) {
    actions.push({
      id: "remove",
      label: t("settings.workspaces.remove"),
      icon: TrashIcon,
      run: () => props.controller.removeWorkspace(row.path),
    })
  }

  return actions
}

async function reveal(path: string) {
  if (!(await openPath?.(path))) toastStatus(t("settings.workspaces.openFailed"), { tone: "error" })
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

.dir {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
}

.dir-icon {
  flex: none;
}

.dir-path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
</style>
