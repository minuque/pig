<template>
  <div class="nav-head">
    <div class="nav-titlebar">
      <Tooltip :shortcut="SHORTCUTS.toggleSidebar.keys[0]">
        <TooltipTrigger>
          <template #render="{ props: part }">
            <IconButton
              v-bind="part"
              class="nav-btn motion-sidebar-close"
              type="button"
              size="m"
              variant="ghost"
              :aria-label="t('nav.collapseSidebar')"
              @click="emit('toggleSidebar')"
            >
              <PanelLeftIcon class="size-icon-lg" />
            </IconButton>
          </template>
        </TooltipTrigger>

        <TooltipContent>{{ t("nav.collapseSidebar") }}</TooltipContent>
      </Tooltip>
    </div>

    <Toolbar class="nav-toolbar" :aria-label="t('nav.sessionActions')">
      <ToolbarButton @click="emit('create', $event.shiftKey)">
        <template #render="{ props: item }">
          <Button
            v-bind="item"
            class="nav-primary motion-plus"
            type="button"
            size="m"
            variant="ghost"
            color="neutral"
            radius="none"
          >
            <MessageCirclePlusIcon class="size-icon-lg" />
            <span>{{ t("session.newSession") }}</span>
          </Button>
        </template>
      </ToolbarButton>

      <ToolbarSeparator class="nav-toolbar-separator" />

      <Popover v-model:open="scopeOpen">
        <Tooltip>
          <TooltipTrigger>
            <template #render="{ props: part }">
              <ToolbarButton v-bind="part">
                <template #render="{ props: item }">
                  <PopoverTrigger v-bind="item">
                    <template #render="{ props: trigger }">
                      <IconButton
                        v-bind="trigger"
                        class="nav-tool"
                        type="button"
                        size="m"
                        variant="ghost"
                        radius="none"
                        :aria-label="t('session.filterByWorkspace')"
                      >
                        <ListFilterIcon class="size-icon-lg" />
                      </IconButton>
                    </template>
                  </PopoverTrigger>
                </template>
              </ToolbarButton>
            </template>
          </TooltipTrigger>

          <TooltipContent>{{ t("session.filterByWorkspace") }}</TooltipContent>
        </Tooltip>

        <ScopeMenu
          :open="scopeOpen"
          :groups="groups"
          :scope-filter="scopeFilter"
          @update:scope-filter="emit('update:scopeFilter', $event)"
          @settings="openIconDialog"
        />
      </Popover>

      <ToolbarSeparator class="nav-toolbar-separator" />

      <Tooltip>
        <TooltipTrigger>
          <template #render="{ props: part }">
            <ToolbarButton v-bind="part" @click="emit('addProject')">
              <template #render="{ props: item }">
                <IconButton
                  v-bind="item"
                  class="nav-tool"
                  type="button"
                  size="m"
                  variant="ghost"
                  radius="none"
                  :aria-label="t('session.addFolder')"
                >
                  <FolderPlusIcon class="size-icon-lg" />
                </IconButton>
              </template>
            </ToolbarButton>
          </template>
        </TooltipTrigger>

        <TooltipContent>{{ t("session.addFolder") }}</TooltipContent>
      </Tooltip>

      <ToolbarSeparator class="nav-toolbar-separator" />

      <Tooltip :shortcut="SHORTCUTS.searchSessions.keys[0]">
        <TooltipTrigger>
          <template #render="{ props: part }">
            <ToolbarButton v-bind="part" @click="emit('update:searchOpen', true)">
              <template #render="{ props: item }">
                <IconButton
                  v-bind="item"
                  class="nav-tool"
                  type="button"
                  size="m"
                  variant="ghost"
                  radius="none"
                  :aria-label="t('nav.search')"
                >
                  <SearchIcon class="size-icon-lg" />
                </IconButton>
              </template>
            </ToolbarButton>
          </template>
        </TooltipTrigger>

        <TooltipContent>{{ t("nav.search") }}</TooltipContent>
      </Tooltip>
    </Toolbar>

    <ProjectIconDialog
      v-if="iconDialogMounted || iconPath !== undefined"
      :path="iconPath"
      @close="iconPath = undefined"
    />
  </div>
</template>

<script setup lang="ts">
import { SHORTCUTS } from "@utils/shortcuts.js"
import { useI18n } from "@i18n/index.js"
import { defineAsyncComponent, nextTick, shallowRef, watch } from "vue"
import ScopeMenu from "@features/session-nav/components/ScopeMenu.vue"

const ProjectIconDialog = defineAsyncComponent(
  () => import("@features/session-nav/components/ProjectIconDialog.vue"),
)
import type { SessionGroup } from "@features/session-nav/type.js"
import {
  FolderPlusIcon,
  MessageCirclePlusIcon,
  SearchIcon,
  PanelLeftIcon,
  ListFilterIcon,
} from "@components/icons/index.js"
import { Button, IconButton } from "@pig/ui/button"
import { Popover, PopoverTrigger } from "@pig/ui/popover"
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@pig/ui/toolbar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineProps<{
  groups: readonly SessionGroup[]
  scopeFilter: ReadonlySet<string>
}>()

const emit = defineEmits<{
  "update:searchOpen": [open: boolean]
  "update:scopeFilter": [scopeFilter: ReadonlySet<string>]
  toggleSidebar: []
  addProject: []
  create: [inCurrent: boolean]
}>()
const { t } = useI18n()
const scopeOpen = shallowRef(false)
const iconPath = shallowRef<string>()
const iconDialogMounted = shallowRef(false)

watch(
  iconPath,
  (value) => {
    if (value !== undefined) iconDialogMounted.value = true
  },
  { immediate: true },
)

async function openIconDialog(canonicalPath: string): Promise<void> {
  scopeOpen.value = false
  await nextTick()
  iconPath.value = canonicalPath
}
</script>

<style scoped>
.nav-head {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
  padding-block: 0 var(--space-2xs);
}

.nav-titlebar {
  display: flex;
  align-items: center;
  min-width: 0;
  height: var(--header-height);
  padding-inline: var(--space-xs);
}

.nav-btn {
  -webkit-app-region: no-drag;
  app-region: no-drag;
}

html[data-pig-desktop-platform="darwin"] .nav-titlebar {
  padding-inline-start: calc(var(--traffic-lights-width) + var(--space-xs));
}

html:is([data-pig-desktop-platform="win32"], [data-pig-desktop-platform="linux"]) .nav-titlebar {
  -webkit-app-region: drag;
  app-region: drag;
}

.nav-toolbar {
  display: flex;
  align-items: stretch;
  block-size: var(--control-md);
  overflow: hidden;
  margin-inline: var(--space-xs);
  border: var(--border-width) solid var(--border-input);
  border-radius: var(--radius-control);
  background-color: var(--control-bg);
  background-clip: padding-box;
  box-shadow: var(--control-shadow);
}

.nav-toolbar > :first-child {
  border-start-start-radius: inherit;
  border-end-start-radius: inherit;
}

.nav-toolbar > :last-child {
  border-start-end-radius: inherit;
  border-end-end-radius: inherit;
}

.nav-toolbar [data-button]:focus-visible {
  outline-offset: -2px;
}

.nav-toolbar-separator {
  flex: none;
  inline-size: var(--border-width);
  background-color: var(--border-subtle);
}

.nav-primary[data-button] {
  box-sizing: border-box;
  flex: 1;
  block-size: auto;
  justify-content: flex-start;
  gap: var(--space-xs);
  min-width: 0;
  margin: 0;
  padding-inline: var(--space-xs);
  font-weight: 400;
}

.nav-tool[data-slot] {
  block-size: auto;
  inline-size: var(--control-md);
}

.nav-toolbar [data-button]:active {
  transform: none;
}

.nav-primary[data-button] svg {
  color: inherit;
}

.nav-primary[data-button],
.nav-tool[data-slot] {
  color: var(--fg-secondary);
  transition: color var(--duration-fast) var(--ease-out);
}

.nav-primary[data-button]:hover,
.nav-primary[data-button]:focus-visible,
.nav-tool[data-slot]:hover,
.nav-tool[data-slot]:focus-visible,
.nav-tool[data-slot][data-open] {
  color: var(--fg);
}
</style>
