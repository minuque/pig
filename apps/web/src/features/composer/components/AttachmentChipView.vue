<template>
  <NodeViewWrapper as="span" class="chip-node" contenteditable="false" spellcheck="false">
    <InlineChip :label="name" :tip="name" :data-attachment-chip="id">
      <template #icon>
        <ImageIcon v-if="isImage" class="inline-chip-icon" aria-hidden="true" />
        <LanguageIcon
          v-else
          :language="mentionLanguage(name)"
          class="chip-lang-icon"
          aria-hidden="true"
        />
      </template>
    </InlineChip>
  </NodeViewWrapper>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3"
import { ImageIcon } from "@components/icons/index.js"
import LanguageIcon from "@components/icons/LanguageIcon.vue"
import InlineChip from "@features/composer/components/InlineChip.vue"
import { mentionLanguage } from "@features/composer/lib/editor/reply-citation.js"

const IMAGE = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|heic)$/iu

const props = defineProps(nodeViewProps)
const id = computed(() => String(props.node.attrs["id"] ?? ""))
const name = computed(() => String(props.node.attrs["name"] ?? ""))
const isImage = computed(() => IMAGE.test(name.value))
</script>

<style scoped>
.chip-lang-icon {
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
}
</style>
