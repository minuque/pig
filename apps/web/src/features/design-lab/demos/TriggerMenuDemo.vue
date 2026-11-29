<template>
  <Story title="TriggerMenu">
    <Variant title="Slash commands and @ mentions">
      <div class="wrap">
        <TriggerMenu :triggers="TRIGGERS" @select="onSelect">
          <TriggerMenuInput
            class="input"
            rows="3"
            aria-label="Prompt editor"
            placeholder="Type / for commands or @ for files"
          />

          <div class="sr-only">
            <TriggerMenuStatus />
          </div>

          <TriggerMenuContent data-menu-content class="reveal-menu popup">
            <TriggerMenuEmpty class="empty">No matching items</TriggerMenuEmpty>

            <TriggerMenuList v-slot="{ state }" data-menu-viewport>
              <TriggerMenuItem
                v-for="item in state.items as TriggerMenuDataItem[]"
                :key="item.value"
                :value="item.value"
                :label="item.label"
                data-menu-item
              >
                {{ item.label }}
              </TriggerMenuItem>
            </TriggerMenuList>
          </TriggerMenuContent>
        </TriggerMenu>

        <span class="meta">Last inserted: {{ last }}</span>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import {
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuEmpty,
  TriggerMenuInput,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
  type TriggerDefinition,
  type TriggerMenuDataItem,
} from "@pig/ui/trigger-menu"

const COMMANDS: TriggerMenuDataItem[] = [
  { value: "/compact", label: "/compact" },
  { value: "/model", label: "/model" },
  { value: "/clear", label: "/clear" },
]
const FILES: TriggerMenuDataItem[] = [
  { value: "tokens.css", label: "tokens.css" },
  { value: "BadgeDemo.vue", label: "BadgeDemo.vue" },
  { value: "nav.ts", label: "nav.ts" },
]
const TRIGGERS: TriggerDefinition[] = [
  { char: "/", type: "command", items: COMMANDS },
  { char: "@", type: "mention", items: FILES },
]
const last = ref("None")

function onSelect(value: unknown) {
  last.value = String(value)
}
</script>

<style scoped>
.wrap {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  max-inline-size: 380px;
}

.input {
  box-sizing: border-box;
  inline-size: 100%;
  padding: var(--space-xs) var(--space-sm);
  border: var(--border-width) solid var(--control-border);
  border-radius: var(--radius-control);
  background: var(--control-bg);
  background-clip: padding-box;
  color: var(--fg);
  font-family: var(--font-sans);
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  resize: vertical;
}

.input::placeholder {
  color: var(--fg-muted);
}

.input:focus-visible {
  outline: 2px solid var(--focus-color);
  outline-offset: -1px;
}

.popup {
  min-inline-size: 220px;
}

.empty {
  padding: var(--space-sm) var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-align: center;
}

.meta {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}
</style>
