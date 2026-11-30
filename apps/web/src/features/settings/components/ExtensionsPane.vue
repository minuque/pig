<template>
  <ExtensionDetail v-if="opened" :scope="openedScope" :item="opened" />

  <section v-else class="pane">
    <ScopeToolbar
      :label="t('settings.extensions.title')"
      :scope="scope"
      :workspace="workspace"
      :query="query"
      @update:scope="scope = $event"
      @update:query="query = $event"
    />

    <EmptyState
      v-if="state.error.value && !state.view.value"
      :title="t('settings.extensions.loadFailedTitle')"
      :description="state.error.value"
    >
      <template #art><HairlineArt figure="plug" /></template>
      <template #actions><RetryButton :action="state.refresh" /></template>
    </EmptyState>

    <EmptyState
      v-else-if="state.view.value && query.trim() && !groups.length"
      live
      :title="t('settings.extensions.noMatch', { query: query.trim() })"
    >
      <template #art><HairlineArt figure="query" /></template>
    </EmptyState>

    <section v-for="group in groups" :key="group.id" class="group">
      <h2 class="group-title">{{ group.title }}</h2>

      <p v-if="!group.items.length" class="desc empty">{{ t("settings.extensions.emptyBody") }}</p>

      <CardList v-else>
        <CardRow v-for="item in group.items" :key="item.path" interactive class="row">
          <button type="button" class="open" @click="open(item)">
            <span class="copy">
              <span class="title">
                <span class="label">{{ item.name }}</span>

                <Badge v-if="!item.piEnabled" size="s" variant="soft" color="neutral">
                  {{ t("settings.extensions.piDisabled") }}
                </Badge>
              </span>

              <span class="desc source">{{ item.source }}</span>
            </span>
          </button>

          <Switch
            v-if="item.scope !== 'builtin'"
            :aria-label="item.name"
            :disabled="!item.piEnabled"
            :model-value="item.enabled"
            @update:model-value="state.setEnabled(item, $event)"
          />
        </CardRow>
      </CardList>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, shallowRef, watch } from "vue"
import type { ExtensionView } from "@pig/protocol"
import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import ExtensionDetail from "@features/settings/components/ExtensionDetail.vue"
import ScopeToolbar from "@features/settings/components/ScopeToolbar.vue"
import { useExtensions } from "@features/settings/hooks/use-extensions.js"
import { SETTINGS_TRAIL } from "@features/settings/hooks/use-settings-dialog.js"
import { useI18n } from "@i18n/index.js"
import { Badge } from "@pig/ui/badge"
import { CardList, CardRow } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { Switch } from "@pig/ui/switch"

defineProps<{ workspace: string | undefined }>()

const { t } = useI18n()
const trail = inject(SETTINGS_TRAIL)
const scope = ref("global")
const query = ref("")
const state = useExtensions(scope)
const opened = shallowRef<ExtensionView>()
const openedScope = computed(() => (opened.value?.scope === "project" ? scope.value : "global"))

function matches(item: ExtensionView): boolean {
  const q = query.value.trim().toLowerCase()
  return !q || `${item.name} ${item.source}`.toLowerCase().includes(q)
}

function open(item: ExtensionView) {
  opened.value = item
}

const groups = computed(() => {
  const view = state.view.value

  if (!view) return []
  const searching = Boolean(query.value.trim())
  const own = {
    id: "own",
    title:
      scope.value === "global"
        ? t("settings.extensions.userGroup")
        : t("settings.extensions.projectGroup"),
    items: view.extensions.filter(matches),
  }
  return [
    own,
    {
      id: "inherited",
      title: t("settings.extensions.userGroup"),
      items: view.inherited.filter(matches),
    },
    {
      id: "builtin",
      title: t("settings.extensions.builtinGroup"),
      items: view.builtin.filter(matches),
    },
  ].filter((group) => group.items.length || (group === own && !searching))
})

watch(
  () => [opened.value?.name, t("settings.extensions.title")] as const,
  ([name, label]) => {
    if (!trail) return
    trail.value = name ? [{ label, action: () => (opened.value = undefined) }, { label: name }] : []
  },
  { immediate: true },
)

onUnmounted(() => {
  if (trail) trail.value = []
})
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.open {
  display: flex;
  flex: 1;
  min-width: 0;
  text-align: start;
}

.empty {
  padding-inline: var(--space-md);
}

.source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
