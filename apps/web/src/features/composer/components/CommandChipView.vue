<template>
  <NodeViewWrapper as="span" class="chip-node" contenteditable="false" spellcheck="false">
    <InlineChip
      tone="accent"
      :label="label"
      :tip="`/${label}`"
      :data-command-chip="name"
      :data-command-kind="isSkill ? 'skill' : undefined"
    >
      <template #icon>
        <ZapIcon v-if="isSkill" class="inline-chip-icon" aria-hidden="true" />
        <SquareTerminalIcon v-else class="inline-chip-icon" aria-hidden="true" />
      </template>
    </InlineChip>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3"
import { SquareTerminalIcon, ZapIcon } from "@components/icons/index.js"
import InlineChip from "@features/composer/components/InlineChip.vue"

const props = defineProps(nodeViewProps)
const name = computed(() => String(props.node.attrs["name"] ?? ""))
const isSkill = computed(() => props.node.attrs["kind"] === "skill")
const label = computed(() => (isSkill.value ? `skill:${name.value}` : name.value))
</script>
