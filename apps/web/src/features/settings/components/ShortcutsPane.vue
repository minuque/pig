<template>
  <section class="pane">
    <TextFieldRoot
      v-model="query"
      size="m"
      :placeholder="t('settings.shortcuts.search')"
      :aria-label="t('settings.shortcuts.search')"
    >
      <TextFieldSlot>
        <SearchIcon class="size-icon" />
      </TextFieldSlot>
    </TextFieldRoot>

    <EmptyState
      v-if="!groups.length"
      live
      :title="t('settings.shortcuts.noMatch', { query: query.trim() })"
    >
      <template #art><HairlineArt figure="query" /></template>
    </EmptyState>

    <section v-for="group in groups" :key="group.id" class="group">
      <h2 class="group-title">{{ t(`settings.shortcuts.groups.${group.id}`) }}</h2>

      <CardList>
        <CardRow
          v-for="item in group.items"
          :id="shortcutAnchor(item.id)"
          :key="item.id"
          class="row"
        >
          <h3 class="label">{{ t(`settings.shortcuts.items.${item.id}`) }}</h3>

          <span class="keys">
            <template v-for="(key, index) in item.keys" :key="key">
              <span v-if="index > 0" class="keys-sep" aria-hidden="true">
                {{ item.range ? "–" : "/" }}
              </span>

              <Kbd size="s">{{ formatShortcut(key) }}</Kbd>
            </template>
          </span>
        </CardRow>
      </CardList>
    </section>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { formatShortcut } from "@ui-sdk/vue/shortcuts"
import HairlineArt from "@components/empty/HairlineArt.vue"
import { SearchIcon } from "@components/icons/index.js"
import { shortcutAnchor, shortcutGroups } from "@features/settings/lib/shortcut-view.js"
import { useI18n } from "@i18n/index.js"
import { CardList, CardRow } from "@pig/ui/card"
import { EmptyState } from "@pig/ui/empty-state"
import { Kbd } from "@pig/ui/kbd"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"

const { t } = useI18n()
const query = ref("")
const groups = computed(() => shortcutGroups(t, query.value))
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.keys {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
}

.keys-sep {
  color: var(--fg-muted);
  font-size: var(--text-meta);
}
</style>
