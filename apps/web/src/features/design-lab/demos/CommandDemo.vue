<template>
  <Story title="Command">
    <Variant title="Inline search">
      <div class="wrap">
        <Card class="cmd-card">
          <Command v-model:query="query" :filter="false" class="cmd" @action="onAction">
            <TextFieldRoot size="m" variant="soft" color="neutral">
              <template #input="{ props: field }">
                <CommandInput
                  v-bind="field"
                  type="text"
                  placeholder="Filter settings or commands"
                  aria-label="Filter commands"
                />
              </template>

              <TextFieldSlot side="left">
                <SearchIcon class="size-icon" />
              </TextFieldSlot>
            </TextFieldRoot>

            <CommandEmpty v-if="!filtered.length" class="empty">No matching commands</CommandEmpty>

            <CommandList v-else data-menu-viewport class="list">
              <CommandGroup v-for="group in grouped" :key="group.label">
                <CommandGroupLabel data-menu-label>{{ group.label }}</CommandGroupLabel>

                <CommandItem
                  v-for="item in group.items"
                  :key="item.value"
                  :value="item.value"
                  :label="item.label"
                  data-menu-item
                  class="cmd-item"
                >
                  <span>{{ item.label }}</span>
                  <span class="section">{{ item.section }}</span>
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </Card>

        <span class="meta">Selected: {{ selected }}</span>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { SearchIcon } from "@components/icons/index.js"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Card } from "@pig/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from "@pig/ui/command"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"

const ENTRIES = [
  { value: "default-model", label: "Default model", section: "General" },
  { value: "language", label: "Display language", section: "General" },
  { value: "palette", label: "Color palette", section: "Appearance" },
  { value: "code-theme", label: "Code highlight theme", section: "Appearance" },
  { value: "mcp-servers", label: "MCP servers", section: "Tools" },
  { value: "skills", label: "Agent skills", section: "Tools" },
]
const query = ref("")
const selected = ref("None")
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q
    ? ENTRIES.filter(
        (item) => item.label.toLowerCase().includes(q) || item.section.toLowerCase().includes(q),
      )
    : ENTRIES
})
const grouped = computed(() => {
  const map = new Map<string, typeof ENTRIES>()

  for (const item of filtered.value) map.set(item.section, [...(map.get(item.section) ?? []), item])
  return [...map].map(([label, items]) => ({ label, items }))
})

function onAction(value: string) {
  selected.value = value
}
</script>

<style scoped>
.wrap {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  max-inline-size: 360px;
}

.cmd-card[data-slot="card"] {
  padding: var(--space-xs);
}

.cmd {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.list {
  max-block-size: 220px;
  padding: 0;
}

.cmd-item {
  justify-content: space-between;
}

.section {
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.empty {
  padding: var(--space-md) var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-align: center;
}

.meta {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}
</style>
