<template>
  <section class="pane">
    <section v-for="group in groups" :key="group.id" class="group">
      <h2 class="group-title">{{ t(`settings.shortcuts.groups.${group.id}`) }}</h2>

      <CardList>
        <CardRow v-for="item in group.items" :key="item.id" class="row">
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
import { computed } from "vue"
import { formatShortcut } from "@ui-sdk/vue/shortcuts"
import { useI18n } from "@i18n/index.js"
import { CardList, CardRow } from "@pig/ui/card"
import { Kbd } from "@pig/ui/kbd"
import { SHORTCUT_GROUPS, SHORTCUTS, type ShortcutId } from "@utils/shortcuts.js"

const { t } = useI18n()

const groups = computed(() =>
  SHORTCUT_GROUPS.map((id) => ({
    id,
    items: (Object.keys(SHORTCUTS) as ShortcutId[])
      .filter((item) => SHORTCUTS[item].group === id)
      .map((item) => {
        const entry: { keys: readonly string[]; range?: boolean } = SHORTCUTS[item]
        return {
          id: item,
          keys: entry.keys,
          range: entry.range ?? false,
        }
      }),
  })),
)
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
