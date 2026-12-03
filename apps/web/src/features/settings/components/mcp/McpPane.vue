<template>
  <section class="pane">
    <ScopeToolbar
      :label="t('settings.mcp.title')"
      :add-label="t('settings.mcp.add')"
      :scope="scope"
      :workspace="workspace"
      :query="query"
      @update:scope="scope = $event"
      @update:query="query = $event"
      @add="creating = true"
    >
      <template #actions>
        <Tooltip>
          <TooltipTrigger>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                type="button"
                size="m"
                variant="outline"
                color="neutral"
                :disabled="!state.view.value?.servers.length"
                :loading="state.probing.value"
                :aria-label="t('settings.mcp.probeAll')"
                @click="state.probe()"
              >
                <RefreshCwIcon class="size-icon" />
              </IconButton>
            </template>
          </TooltipTrigger>

          <TooltipContent>{{ t("settings.mcp.probeAll") }}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                type="button"
                size="m"
                variant="outline"
                color="neutral"
                :aria-label="t('settings.mcp.importJsonTip')"
                @click="importing = true"
              >
                <BracesIcon class="size-icon" />
              </IconButton>
            </template>
          </TooltipTrigger>

          <TooltipContent>{{ t("settings.mcp.importJsonTip") }}</TooltipContent>
        </Tooltip>
      </template>
    </ScopeToolbar>

    <EmptyState
      v-if="state.error.value && !state.view.value"
      :title="t('settings.mcp.loadFailedTitle')"
      :description="t('settings.mcp.loadFailedBody')"
    >
      <template #art><HairlineArt figure="plug" /></template>
      <template #actions><RetryButton :action="state.refresh" /></template>
    </EmptyState>

    <div v-if="(state.error.value && state.view.value) || state.note.value" class="pane-banners">
      <Banner
        v-if="state.error.value && state.view.value"
        class="pane-banner"
        color="danger"
        size="s"
        dismissible
        @close="state.error.value = undefined"
      >
        {{ state.error.value }}
      </Banner>

      <Banner
        v-if="state.note.value"
        class="pane-banner"
        color="warning"
        variant="surface"
        size="s"
      >
        {{ state.note.value }}
      </Banner>
    </div>

    <section v-if="servers.length || invalid.length" class="mcp-group">
      <h3 class="group-path">{{ state.view.value?.file }}</h3>

      <CardList>
        <McpServerRow
          v-for="server in servers"
          :key="server.name"
          :state="state"
          :server="server"
          :scope="scope"
          :expanded="expandedName === server.name"
          @toggle="toggle(server.name)"
          @renamed="expandedName = $event"
          @jump-global="jumpGlobal(server.name)"
        />

        <CardRow v-for="entry in invalid" :key="`invalid-${entry.name}`" class="mcp-static-row">
          <span class="row-main">
            <span class="row-name">
              {{ entry.name }}
              <Badge size="s" variant="soft" color="warning">{{ t("settings.mcp.invalid") }}</Badge>
            </span>

            <span class="row-sub">{{ entry.message }}</span>
          </span>
        </CardRow>
      </CardList>
    </section>

    <EmptyState
      v-else-if="state.view.value && !query.trim() && !inherited.length"
      :title="t('settings.mcp.emptyTitle')"
      :description="t('settings.mcp.emptyBody')"
    >
      <template #art><HairlineArt figure="hub" /></template>
    </EmptyState>

    <EmptyState
      v-else-if="state.view.value && query.trim() && !inherited.length"
      live
      :title="t('settings.mcp.noMatch', { query: query.trim() })"
      :description="t('settings.mcp.noMatchBody')"
    >
      <template #art><HairlineArt figure="query" /></template>

      <template #actions>
        <Button type="button" variant="secondary" color="neutral" @click="query = ''">
          {{ t("common.clearSearch") }}
        </Button>
      </template>
    </EmptyState>

    <section v-if="inherited.length" class="mcp-group">
      <h3 class="group-title">
        {{ t("settings.mcp.inheritedSection") }}
        <SettingTip :text="t('settings.mcp.createOverrideTip')" />
      </h3>

      <CardList>
        <CardRow v-for="server in inherited" :key="server.name" class="mcp-static-row">
          <span class="row-main">
            <span class="row-name">{{ server.name }}</span>

            <span class="row-sub">
              {{ server.enabled ? t("settings.mcp.enabled") : t("settings.mcp.disabled") }}
            </span>
          </span>

          <Button type="button" size="s" variant="outline" @click="override(server)">
            {{ t("settings.mcp.createOverride") }}
          </Button>

          <Button type="button" size="s" variant="ghost" @click="jumpGlobal(server.name)">
            {{ t("settings.mcp.jumpGlobal") }}
          </Button>
        </CardRow>
      </CardList>
    </section>

    <McpNewDialog v-model:open="creating" :state="state" :scope="scope" @saved="onSaved" />
    <McpImportDialog v-model:open="importing" :state="state" @imported="onImported" />
  </section>
</template>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from "vue"
import { RefreshCwIcon } from "@lucide/vue"
import type { McpServerView } from "@pig/protocol"

import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import { BracesIcon } from "@components/icons/index.js"
import ScopeToolbar from "@features/settings/components/ScopeToolbar.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import McpImportDialog from "@features/settings/components/mcp/McpImportDialog.vue"
import McpNewDialog from "@features/settings/components/mcp/McpNewDialog.vue"
import McpServerRow from "@features/settings/components/mcp/McpServerRow.vue"
import { useMcp } from "@features/settings/hooks/use-mcp.js"
import { SETTINGS_TRAIL } from "@features/settings/hooks/use-settings-dialog.js"
import { searchText } from "@features/settings/lib/mcp-draft.js"
import { useI18n } from "@i18n/index.js"
import { Badge } from "@pig/ui/badge"
import { Banner } from "@pig/ui/banner"
import { Button, IconButton } from "@pig/ui/button"
import { CardList, CardRow } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { toastStatus } from "@pig/ui/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineProps<{ workspace: string | undefined }>()

const { t } = useI18n()
const trail = inject(SETTINGS_TRAIL)
const scope = ref("global")
const state = useMcp(scope)
const query = ref("")
const expandedName = ref<string>()
const creating = ref(false)
const importing = ref(false)

function matches(name: string, extra: string) {
  const q = query.value.trim().toLowerCase()
  return !q || `${name} ${extra}`.toLowerCase().includes(q)
}

const servers = computed(() =>
  (state.view.value?.servers ?? []).filter((s) => matches(s.name, searchText(s.config))),
)
const inherited = computed(() =>
  (state.view.value?.inherited ?? []).filter((s) => matches(s.name, searchText(s.config))),
)
const invalid = computed(() =>
  (state.view.value?.invalid ?? []).filter((entry) => matches(entry.name, entry.message)),
)

function toggle(name: string) {
  expandedName.value = expandedName.value === name ? undefined : name
}

function onSaved(name: string) {
  toastStatus(t("settings.mcp.saved"), { tone: "success" })
  expandedName.value = name
}

function onImported(count: number) {
  toastStatus(t("settings.mcp.imported", { count }), { tone: "success" })
}

async function override(server: McpServerView) {
  if (await state.createProjectOverride(server)) expandedName.value = server.name
}

async function jumpGlobal(name: string) {
  scope.value = "global"
  query.value = ""
  await state.refresh()
  expandedName.value = name
}

watch(
  () => t("settings.mcp.title"),
  (label) => {
    if (trail) trail.value = [{ label }]
  },
  { immediate: true },
)

onUnmounted(() => {
  if (trail) trail.value = []
})
</script>

<style scoped>
.pane {
  position: relative;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: var(--space-lg);
  padding-block-end: var(--space-md);
}

.pane-banners {
  position: absolute;
  inset-block-start: var(--space-xs);
  inset-inline: 0;
  z-index: var(--z-sticky);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  pointer-events: none;
}

.pane-banner {
  pointer-events: auto;
  box-shadow: var(--float-shadow);
}

.mcp-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.group-path,
.group-title {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  margin: 0;
  padding-inline: var(--space-md);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-normal);
}

.group-path {
  font-family: var(--font-mono);
}

.mcp-static-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.row-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  padding-block: var(--space-xs);
}

.row-name {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
}

.row-sub {
  overflow: hidden;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
