<template>
  <CardRow :interactive="expandable && !expanded" class="prompt-row">
    <div class="row-head">
      <component
        :is="expandable ? 'button' : 'span'"
        :type="expandable ? 'button' : undefined"
        class="row-open"
        :aria-expanded="expandable ? expanded : undefined"
        @click="expandable && emit('toggle')"
      >
        <span class="row-main">
          <span class="row-name">
            <span class="mono">/{{ name }}</span>

            <Badge v-if="argumentHint" size="s" variant="soft" color="neutral" class="mono">
              {{ argumentHint }}
            </Badge>

            <Badge v-if="warning" size="s" variant="soft" color="warning" :title="warningTitle">
              {{ warning }}
            </Badge>
          </span>

          <span v-if="description" class="row-sub">{{ description }}</span>
        </span>
      </component>

      <Switch
        v-if="prompt && !readonly"
        :model-value="prompt.enabled"
        size="s"
        :aria-label="name"
        @click.stop
        @update:model-value="state.setEnabled(prompt, $event)"
      />

      <ChevronRightIcon
        v-if="expandable"
        class="row-chevron"
        :data-open="expanded ? '' : undefined"
        @click="emit('toggle')"
      />
    </div>

    <PromptEditorPanel
      v-if="expanded"
      class="row-panel"
      :state="state"
      :path="path"
      :title="name"
      :readonly="readonly"
      :initial-tab="initialTab"
      @removed="emit('removed')"
      @jump-global="emit('jumpGlobal')"
    />
  </CardRow>
</template>

<script setup lang="ts">
import type { PromptTemplateView } from "@pig/protocol"

import { ChevronRightIcon } from "@components/icons/index.js"
import PromptEditorPanel from "@features/settings/components/prompts/PromptEditorPanel.vue"
import type { PromptsState } from "@features/settings/hooks/use-prompts.js"
import { Badge } from "@pig/ui/badge"
import { CardRow } from "@pig/ui/card"
import { Switch } from "@pig/ui/switch"

withDefaults(
  defineProps<{
    state: PromptsState
    path: string
    name: string
    description?: string | undefined
    argumentHint?: string | undefined
    prompt?: PromptTemplateView | undefined
    warning?: string | undefined
    warningTitle?: string | undefined
    expandable?: boolean
    expanded?: boolean
    readonly?: boolean
    initialTab?: "preview" | "edit"
  }>(),
  {
    description: undefined,
    argumentHint: undefined,
    prompt: undefined,
    warning: undefined,
    warningTitle: undefined,
    expandable: true,
    expanded: false,
    readonly: false,
    initialTab: "preview",
  },
)
const emit = defineEmits<{ toggle: []; removed: []; jumpGlobal: [] }>()
</script>

<style scoped>
.prompt-row {
  display: flex;
  flex-direction: column;
}

.row-head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.row-open {
  display: flex;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
}

button.row-open {
  cursor: pointer;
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
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
}

.mono {
  font-family: var(--font-mono);
}

.row-sub {
  overflow: hidden;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-chevron {
  flex: none;
  cursor: pointer;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.row-chevron[data-open] {
  transform: rotate(90deg);
}

.row-panel {
  padding-block: var(--space-sm) var(--space-md);
  box-shadow: var(--separator-top);
}
</style>
