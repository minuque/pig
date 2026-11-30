<template>
  <section class="pane">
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
      v-else-if="state.view.value && !groups.length"
      :title="
        query.trim()
          ? t('settings.extensions.noMatch', { query: query.trim() })
          : t('settings.extensions.emptyTitle')
      "
      :description="query.trim() ? undefined : t('settings.extensions.emptyBody')"
    >
      <template #art><HairlineArt :figure="query.trim() ? 'query' : 'plug'" /></template>
    </EmptyState>

    <section v-for="group in groups" :key="group.id" class="group">
      <h2 class="group-title">{{ group.title }}</h2>

      <CardList>
        <CardRow v-for="item in group.items" :key="item.path" class="row">
          <div class="copy">
            <div class="title">
              <h3 class="label">{{ item.name }}</h3>

              <Badge v-if="!item.piEnabled" size="s" variant="soft" color="neutral">
                {{ t("settings.extensions.piDisabled") }}
              </Badge>
            </div>

            <p class="desc source">{{ item.source }}</p>
          </div>

          <Switch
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
import { computed, ref } from "vue"
import type { ExtensionView } from "@pig/protocol"
import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import ScopeToolbar from "@features/settings/components/ScopeToolbar.vue"
import { useExtensions } from "@features/settings/hooks/use-extensions.js"
import { useI18n } from "@i18n/index.js"
import { Badge } from "@pig/ui/badge"
import { CardList, CardRow } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { Switch } from "@pig/ui/switch"

defineProps<{ workspace: string | undefined }>()

const { t } = useI18n()
const scope = ref("global")
const query = ref("")
const state = useExtensions(scope)

function matches(item: ExtensionView): boolean {
  const q = query.value.trim().toLowerCase()
  return !q || `${item.name} ${item.source}`.toLowerCase().includes(q)
}

const groups = computed(() => {
  const view = state.view.value

  if (!view) return []
  return [
    {
      id: "own",
      title:
        scope.value === "global"
          ? t("settings.extensions.userGroup")
          : t("settings.extensions.projectGroup"),
      items: view.extensions.filter(matches),
    },
    {
      id: "inherited",
      title: t("settings.extensions.userGroup"),
      items: view.inherited.filter(matches),
    },
  ].filter((group) => group.items.length)
})
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.source {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
