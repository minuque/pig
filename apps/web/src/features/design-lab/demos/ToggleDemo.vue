<template>
  <Story title="Toggle">
    <Variant title="Single">
      <div class="row">
        <Toggle v-model:pressed="pinned">
          <template #render="{ props: part, state }">
            <IconButton
              v-bind="part"
              size="s"
              :variant="state.pressed ? 'secondary' : 'ghost'"
              :color="state.pressed ? 'accent' : 'neutral'"
              :aria-label="state.pressed ? 'Unpin' : 'Pin'"
            >
              <PinIcon class="size-icon-sm" />
            </IconButton>
          </template>
        </Toggle>

        <span class="meta">{{ pinned ? "Pinned" : "Unpinned" }}</span>
      </div>
    </Variant>

    <Variant title="Group (single)">
      <div class="row">
        <ToggleGroup v-model="scope" class="group" :deselectable="false" aria-label="Scope">
          <Toggle v-for="option in SCOPES" :key="option" :value="option">
            <template #render="{ props: part, state }">
              <Button
                v-bind="part"
                size="s"
                :variant="state.pressed ? 'secondary' : 'ghost'"
                :color="state.pressed ? 'accent' : 'neutral'"
              >
                {{ option }}
              </Button>
            </template>
          </Toggle>
        </ToggleGroup>

        <span class="meta">{{ scope[0] }}</span>
      </div>
    </Variant>

    <Variant title="Group (multiple)">
      <div class="row">
        <ToggleGroup v-model="features" class="group" multiple aria-label="Capabilities">
          <Toggle v-for="item in FEATURES" :key="item" :value="item">
            <template #render="{ props: part, state }">
              <Button
                v-bind="part"
                size="s"
                :variant="state.pressed ? 'secondary' : 'outline'"
                :color="state.pressed ? 'accent' : 'neutral'"
              >
                {{ item }}
              </Button>
            </template>
          </Toggle>
        </ToggleGroup>

        <span class="meta">{{ features.join(", ") || "None" }}</span>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import { PinIcon } from "@components/icons/index.js"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button, IconButton } from "@pig/ui/button"
import { Toggle, ToggleGroup } from "@pig/ui/toggle"

const SCOPES = ["All", "Project", "Global"] as const
const FEATURES = ["Thinking", "Vision", "Tools"] as const
const pinned = ref(true)
const scope = ref<string[]>(["All"])
const features = ref<string[]>(["Thinking", "Tools"])
</script>

<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
}

.group {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
}

.meta {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}
</style>
