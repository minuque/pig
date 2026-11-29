<template>
  <CardRow :interactive="expandable && !expanded" class="skill-row">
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
            {{ name }}

            <Tooltip v-if="manualOnly">
              <TooltipTrigger>
                <template #render="{ props: part }">
                  <Badge v-bind="part" size="s" variant="soft" color="neutral">
                    {{ t("settings.skills.manualOnly") }}
                  </Badge>
                </template>
              </TooltipTrigger>

              <TooltipContent>{{ t("settings.skills.manualOnlyTip") }}</TooltipContent>
            </Tooltip>

            <Badge v-if="warning" size="s" variant="soft" color="warning" :title="warningTitle">
              {{ warning }}
            </Badge>
          </span>

          <span v-if="description" class="row-sub">{{ description }}</span>
        </span>
      </component>

      <Switch
        v-if="skill && !readonly"
        :model-value="skill.enabled"
        size="s"
        :aria-label="name"
        @click.stop
        @update:model-value="state.setEnabled(skill, $event)"
      />

      <ChevronRightIcon
        v-if="expandable"
        class="row-chevron"
        :data-open="expanded ? '' : undefined"
        @click="emit('toggle')"
      />
    </div>

    <SkillEditorPanel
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
import type { SkillView } from "@pig/protocol"

import { ChevronRightIcon } from "@components/icons/index.js"
import SkillEditorPanel from "@features/settings/components/skills/SkillEditorPanel.vue"
import type { SkillsState } from "@features/settings/hooks/use-skills.js"
import { useI18n } from "@i18n/index.js"
import { Badge } from "@pig/ui/badge"
import { CardRow } from "@pig/ui/card"
import { Switch } from "@pig/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

withDefaults(
  defineProps<{
    state: SkillsState
    path: string
    name: string
    description?: string | undefined
    skill?: SkillView | undefined
    manualOnly?: boolean
    warning?: string | undefined
    warningTitle?: string | undefined
    expandable?: boolean
    expanded?: boolean
    readonly?: boolean
    initialTab?: "preview" | "edit"
  }>(),
  {
    description: undefined,
    skill: undefined,
    manualOnly: false,
    warning: undefined,
    warningTitle: undefined,
    expandable: true,
    expanded: false,
    readonly: false,
    initialTab: "preview",
  },
)
const emit = defineEmits<{ toggle: []; removed: []; jumpGlobal: [] }>()
const { t } = useI18n()
</script>

<style scoped>
.skill-row {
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
