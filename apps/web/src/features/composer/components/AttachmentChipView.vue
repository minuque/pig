<template>
  <NodeViewWrapper as="span" class="chip-node" contenteditable="false" spellcheck="false">
    <InlineChip :label="name" :tip="name" :data-attachment-chip="id">
      <template #icon>
        <LanguageIcon :language="mentionLanguage(name)" class="chip-lang-icon" aria-hidden="true" />
      </template>
    </InlineChip>

    <span v-if="attachment" class="chip-size">{{ formatFileSize(attachment.size) }}</span>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import { computed, inject } from "vue"
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3"
import LanguageIcon from "@components/icons/LanguageIcon.vue"
import InlineChip from "@features/composer/components/InlineChip.vue"
import { formatFileSize } from "@features/composer/lib/attachment-size.js"
import { composerAttachmentKey } from "@features/composer/lib/editor/chip-actions.js"
import { mentionLanguage } from "@features/composer/lib/editor/reply-citation.js"

const props = defineProps(nodeViewProps)
const lookup = inject(composerAttachmentKey, undefined)
const id = computed(() => String(props.node.attrs["id"] ?? ""))
const name = computed(() => String(props.node.attrs["name"] ?? ""))
const attachment = computed(() => lookup?.(id.value))
</script>

<style scoped>
.chip-lang-icon {
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
}

.chip-size {
  margin-inline-start: var(--space-2xs);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  user-select: none;
}
</style>
