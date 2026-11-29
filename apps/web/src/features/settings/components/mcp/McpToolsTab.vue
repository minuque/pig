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
          <SelectTrigger variant="ghost" :aria-label="`${tool.name} ${t('settings.mcp.exposure')}`">
            {{ ruleOf(tool.name) ?? t("settings.mcp.toolFollowDefault") }}
          </SelectTrigger>

          <SelectContent>
            <SelectItem :value="DEFAULT">{{ t("settings.mcp.toolFollowDefault") }}</SelectItem>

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
            <SelectTrigger variant="ghost" :aria-label="`${pattern} ${t('settings.mcp.exposure')}`">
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
}

.tool-list {
  display: flex;
  flex-direction: column;
  max-block-size: 20rem;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.tool-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-block-size: var(--control-md);
}

.tool-row + .tool-row {
  box-shadow: var(--separator-top);
}

.tool-open {
  display: flex;
  flex: 1;
  min-inline-size: 0;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-xs) 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.tool-name {
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  transition: color var(--duration-fast) var(--ease-out);
}

.tool-pattern {
  flex: 1;
  min-inline-size: 0;
}

.tool-open:hover .tool-name {
  color: var(--fg);
}

.tool-desc {
  overflow: hidden;
  inline-size: 100%;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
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
