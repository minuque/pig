<template>
  <section class="tools-tab">
    <h4 v-if="tools.length" class="tools-title">
      {{ t("settings.mcp.toolsCount", { count: tools.length }) }}
      <SettingTip :text="t('settings.mcp.toolOverrideTip')" />
    </h4>

    <ul v-if="tools.length" class="tool-list">
      <li v-for="tool in tools" :key="tool.name" class="tool-row">
        <button type="button" class="tool-open" @click="selected = tool">
          <span class="tool-name">{{ tool.name }}</span>
          <span v-if="tool.description" class="tool-desc">{{ tool.description }}</span>
        </button>

        <Select
          size="s"
          :model-value="ruleOf(tool.name) ?? DEFAULT"
          @update:model-value="setRule(tool.name, $event)"
        >
          <SelectTrigger
            class="tool-exposure"
            variant="ghost"
            :data-default="!ruleOf(tool.name) ? '' : undefined"
            :data-overridden="ruleOf(tool.name) ? '' : undefined"
            :aria-label="`${tool.name} ${t('settings.mcp.exposure')}`"
          >
            {{
              ruleOf(tool.name) ?? t("settings.mcp.toolFollowDefault", { value: server.exposure })
            }}
          </SelectTrigger>

          <SelectContent>
            <SelectItem :value="DEFAULT">
              {{ t("settings.mcp.toolFollowDefault", { value: server.exposure }) }}
            </SelectItem>

            <SelectItem v-for="option in EXPOSURES" :key="option" :value="option">
              {{ option }}
            </SelectItem>
          </SelectContent>
        </Select>
      </li>
    </ul>

    <div v-else class="tools-empty">
      <span>{{ t("settings.mcp.toolsEmpty") }}</span>
      <SettingTip :text="t('settings.mcp.toolOverrideTip')" />
    </div>

    <template v-if="extraRules.length">
      <h4 class="tools-title">{{ t("settings.mcp.rules") }}</h4>

      <ul class="tool-list">
        <li v-for="[pattern, value] in extraRules" :key="pattern" class="tool-row">
          <span class="tool-name tool-pattern">{{ pattern }}</span>

          <Select size="s" :model-value="value" @update:model-value="setRule(pattern, $event)">
            <SelectTrigger
              class="tool-exposure"
              variant="ghost"
              data-overridden
              :aria-label="`${pattern} ${t('settings.mcp.exposure')}`"
            >
              {{ value }}
            </SelectTrigger>

            <SelectContent>
              <SelectItem v-for="option in EXPOSURES" :key="option" :value="option">
                {{ option }}
              </SelectItem>
            </SelectContent>
          </Select>

          <IconButton
            type="button"
            size="s"
            variant="ghost"
            color="neutral"
            class="remove-rule"
            :aria-label="t('settings.mcp.form.removeRow')"
            @click="state.setToolExposure(server, pattern, null)"
          >
            <TrashIcon class="size-icon-sm" />
          </IconButton>
        </li>
      </ul>
    </template>

    <McpToolDialog
      :tool="selected"
      :exposure="selected ? toolExposureFor(server, selected.name) : server.exposure"
      @close="selected = undefined"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import type { McpExposure, McpServerView, McpToolView } from "@pig/protocol"

import { TrashIcon } from "@components/icons/index.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import McpToolDialog from "@features/settings/components/mcp/McpToolDialog.vue"
import type { McpState } from "@features/settings/hooks/use-mcp.js"
import { EXPOSURES, toolExposureFor } from "@features/settings/lib/mcp-draft.js"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"

const DEFAULT = "__default__"
const props = defineProps<{ state: McpState; server: McpServerView }>()
const { t } = useI18n()
const selected = ref<McpToolView>()
const tools = computed(() => props.state.probes.value[props.server.name]?.tools ?? [])
const rules = computed(
  () => (props.server.config.toolExposure ?? {}) as Record<string, McpExposure>,
)
const extraRules = computed(() => {
  const names = new Set(tools.value.map((tool) => tool.name))
  return Object.entries(rules.value).filter(([pattern]) => !names.has(pattern))
})

function ruleOf(name: string): McpExposure | undefined {
  return Object.hasOwn(rules.value, name) ? rules.value[name] : undefined
}

function setRule(name: string, value: unknown) {
  const next = value === DEFAULT ? null : (value as McpExposure)

  if (next === (ruleOf(name) ?? null)) return
  void props.state.setToolExposure(props.server, name, next)
}
</script>

<style scoped>
.tools-tab {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.tools-title {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  font-variant-numeric: tabular-nums;
  line-height: var(--text-meta--line-height);
}

.tool-list + .tools-title {
  margin-block-start: var(--space-sm);
}

.tool-list {
  display: flex;
  flex-direction: column;
  max-block-size: 22rem;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-block-start: var(--border-width) solid var(--border-subtle);
  list-style: none;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.tool-list:hover,
.tool-list:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.tool-row {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-md);
  min-block-size: var(--control-lg);
  padding-inline: var(--space-xs) var(--space-2xs);
  transition: background-color var(--duration-fast) var(--ease-out);
}

.tool-row + .tool-row {
  border-block-start: var(--border-width) solid var(--border-subtle);
}

@media (hover: hover) {
  .tool-row:hover {
    background-color: var(--bg-hover);
  }
}

.tool-open {
  display: flex;
  flex: 1;
  min-inline-size: 0;
  flex-direction: column;
  gap: var(--space-2xs);
  padding-block: var(--space-xs);
  border: 0;
  border-radius: var(--radius-min);
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.tool-open:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: -2px;
}

.tool-name {
  overflow: hidden;
  max-inline-size: 100%;
  color: var(--fg);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-meta--line-height);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-pattern {
  flex: 1;
  min-inline-size: 0;
  padding-block: var(--space-xs);
}

.tool-desc {
  overflow: hidden;
  inline-size: 100%;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-exposure {
  flex: none;
}

.tool-exposure[data-default] {
  color: var(--fg-muted);
}

@media (hover: hover) {
  .tool-exposure[data-default]:hover {
    color: var(--fg);
  }
}

.tool-exposure[data-default][data-open] {
  color: var(--fg);
}

.tool-exposure[data-overridden] {
  color: var(--fg);
  font-weight: var(--font-weight-medium);
}

.remove-rule:hover,
.remove-rule:focus-visible {
  color: var(--danger-text);
}

.tools-empty {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  margin: 0;
  color: var(--fg-muted);
  font-size: var(--text-meta);
}
</style>
