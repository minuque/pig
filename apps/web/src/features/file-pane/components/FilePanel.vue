<template>
  <Card class="file-panel" :aria-label="t('files.title')">
    <template #render="{ props: part }">
      <section v-bind="part">
        <header class="file-panel-head">
          <Tooltip>
            <TooltipTrigger>
              <template #render="{ props: part }">
                <IconButton
                  v-bind="part"
                  type="button"
                  size="s"
                  variant="ghost"
                  color="neutral"
                  :aria-label="t('files.toggleTree')"
                  :aria-pressed="pane.treeShown.value"
                  @click="pane.toggleTree"
                >
                  <PanelLeftIcon v-if="pane.treeShown.value" class="size-icon" />
                  <SquarePaddingLeftIcon v-else class="size-icon" />
                </IconButton>
              </template>
            </TooltipTrigger>

            <TooltipContent>{{ t("files.toggleTree") }}</TooltipContent>
          </Tooltip>

          <FileTabs class="file-panel-tabs" />

          <IconButton
            type="button"
            size="s"
            variant="ghost"
            color="neutral"
            :aria-label="t('files.search')"
            @click="pane.focusSearch()"
          >
            <SearchIcon class="size-icon" />
          </IconButton>
        </header>

        <div ref="body" class="file-panel-body">
          <Resizable class="file-panel-split" :controller="tree" @layout-commit="onLayoutCommit">
            <ResizablePanel
              :id="TREE_ID"
              :default-size="pane.treeShown.value ? `${storedTreeWidth()}px` : 0"
              :min-size="`${TREE_MIN}px`"
              collapsible
              :collapsed-size="0"
              class="file-panel-col file-panel-tree"
            >
              <FileSearch><FileTree /></FileSearch>
            </ResizablePanel>

            <ResizableHandle>
              <template #render="{ props: part }">
                <ResizeHandle v-bind="part" class="file-panel-handle" />
              </template>
            </ResizableHandle>

            <ResizablePanel
              id="files-viewer"
              :min-size="`${VIEWER_MIN}px`"
              class="file-panel-col file-panel-viewer"
            >
              <FileViewer v-if="active" :key="active" :path="active" />

              <EmptyState
                v-else
                :title="t('files.empty')"
                :description="pane.treeShown.value ? t('files.emptyHint') : undefined"
              />
            </ResizablePanel>
          </Resizable>
        </div>
      </section>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from "vue"
import {
  createResizableController,
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from "@ui-sdk/vue/resizable"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Card } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { ResizeHandle } from "@pig/ui/resize-handle"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { PanelLeftIcon, SquarePaddingLeftIcon, SearchIcon } from "@components/icons/index.js"
import FileTabs from "@features/file-pane/components/FileTabs.vue"
import FileSearch from "@features/file-pane/components/FileSearch.vue"
import FileTree from "@features/file-pane/components/FileTree.vue"
import FileViewer from "@features/file-pane/components/FileViewer.vue"
import {
  TREE_MIN,
  persistTreeWidth,
  storedTreeWidth,
  useFilePane,
} from "@features/file-pane/index.js"
import { usePanelSlide } from "@components/layout/hooks/use-panel-slide.js"
import { lockWidth } from "@utils/width-lock.js"

const TREE_ID = "files-tree"
const VIEWER_MIN = 200
const { t } = useI18n()
const pane = useFilePane()
const active = computed(() => pane.tabs.value.active)
const tree = createResizableController()
const body = useTemplateRef("body")
const { resizing, onLayoutCommit } = usePanelSlide({
  controller: tree,
  id: TREE_ID,
  open: pane.treeShown,
  setOpen: (open) => {
    if (pane.treeShown.value !== open) pane.toggleTree()
  },
  parts() {
    const root = body.value
    const panel = root?.querySelector<HTMLElement>(".file-panel-tree")
    const inner = panel?.querySelector<HTMLElement>(":scope > *")
    const content = root?.querySelector<HTMLElement>(".file-panel-viewer")
    return panel && inner && content ? { panel, inner, content } : undefined
  },
  onExpand: () => tree.resize(TREE_ID, `${storedTreeWidth()}px`),
  onCommit: (layout) => persistTreeWidth(((body.value?.clientWidth ?? 0) * (layout[0] ?? 0)) / 100),
})

let unlockViewer: (() => void) | undefined

watch(resizing, (active) => {
  unlockViewer?.()
  unlockViewer = active
    ? lockWidth(body.value?.querySelector<HTMLElement>(".file-panel-viewer > *"))
    : undefined
})

onMounted(() => {
  if (pane.treeShown.value === tree.isCollapsed(TREE_ID))
    if (pane.treeShown.value) tree.expand(TREE_ID)
    else tree.collapse(TREE_ID)
})
</script>

<style scoped>
.file-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-block-size: 0;
  padding: 0;
  background: var(--bg-surface);
}

.file-panel-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-2xs);
  padding: var(--space-2xs) var(--space-xs);
  border-block-end: var(--border-width) solid var(--border-subtle);
}

.file-panel-tabs {
  flex: 1;
  min-inline-size: 0;
}

.file-panel-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-block-size: 0;
}

.file-panel-split {
  display: flex;
  flex: 1;
  min-block-size: 0;
}

.file-panel-col {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
}

.file-panel-tree {
  overflow: hidden;
}

.file-panel-handle {
  inline-size: var(--border-width);
  background: var(--border-subtle);
}
</style>
