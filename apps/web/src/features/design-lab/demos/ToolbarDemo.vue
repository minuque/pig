<template>
  <Story title="Toolbar">
    <Variant title="Session actions">
      <div class="wrap">
        <Toolbar class="bar" aria-label="Session actions">
          <ToolbarButton @click="last = 'New session'">
            <template #render="{ props: item }">
              <Button
                v-bind="item"
                class="primary"
                type="button"
                size="m"
                variant="ghost"
                color="neutral"
                radius="none"
              >
                <MessageCirclePlusIcon class="size-icon-lg" />
                <span>New session</span>
              </Button>
            </template>
          </ToolbarButton>

          <ToolbarSeparator class="sep" />

          <ToolbarButton @click="last = 'Filter'">
            <template #render="{ props: item }">
              <IconButton
                v-bind="item"
                type="button"
                size="m"
                variant="ghost"
                radius="none"
                aria-label="Filter sessions"
              >
                <ListFilterIcon class="size-icon-lg" />
              </IconButton>
            </template>
          </ToolbarButton>

          <ToolbarButton @click="last = 'Search'">
            <template #render="{ props: item }">
              <IconButton
                v-bind="item"
                type="button"
                size="m"
                variant="ghost"
                radius="none"
                aria-label="Search sessions"
              >
                <SearchIcon class="size-icon-lg" />
              </IconButton>
            </template>
          </ToolbarButton>

          <ToolbarButton @click="last = 'Settings'">
            <template #render="{ props: item }">
              <IconButton
                v-bind="item"
                type="button"
                size="m"
                variant="ghost"
                radius="none"
                aria-label="Settings"
              >
                <SettingsIcon class="size-icon-lg" />
              </IconButton>
            </template>
          </ToolbarButton>
        </Toolbar>

        <span class="meta">Last action: {{ last }}</span>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import {
  ListFilterIcon,
  MessageCirclePlusIcon,
  SearchIcon,
  SettingsIcon,
} from "@components/icons/index.js"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button, IconButton } from "@pig/ui/button"
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@pig/ui/toolbar"

const last = ref("None")
</script>

<style scoped>
.wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-xs);
}

.bar {
  display: inline-flex;
  align-items: stretch;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-control);
  background: var(--bg-surface);
  background-clip: padding-box;
}

.primary {
  padding-inline: var(--space-sm);
}

.sep {
  align-self: stretch;
  inline-size: var(--border-width);
  background: var(--border);
}

.meta {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}
</style>
