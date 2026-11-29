<template>
  <div class="skill-preview">
    <div class="preview-meta">
      <div class="path-row">
        <span class="path-text">{{ path }}</span>
        <CopyButton class="path-copy" :text="path" :label="t('settings.skills.copyPath')" />
      </div>

      <div v-if="files.length" class="file-chips" :aria-label="t('settings.skills.files')">
        <button
          v-for="file in files"
          :key="file"
          type="button"
          class="file-chip"
          @click="previewFile = file"
        >
          <FileTextIcon class="size-icon-sm" />
          <span>{{ file }}</span>
        </button>
      </div>

      <span v-else class="no-files">{{ t("settings.skills.noFiles") }}</span>
    </div>

    <div class="preview-body">
      <MarkdownContent :nodes="nodes" />
    </div>

    <SkillAssetDialog
      :state="state"
      :skill-path="path"
      :file="previewFile"
      @close="previewFile = undefined"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue"

import { FileTextIcon } from "@components/icons/index.js"
import SkillAssetDialog from "@features/settings/components/skills/SkillAssetDialog.vue"
import type { SkillsState } from "@features/settings/hooks/use-skills.js"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"
import MarkdownContent from "@features/transcript-view/components/markdown/MarkdownContent.vue"
import { useMarkdownNodes } from "@features/transcript-view/hooks/use-markdown-nodes.js"
import { useI18n } from "@i18n/index.js"

const props = defineProps<{ state: SkillsState; path: string; body: string; files: string[] }>()
const { t } = useI18n()
const previewFile = ref<string>()
const nodes = useMarkdownNodes({
  text: () => props.body,
  streaming: () => false,
  cacheKey: () => `skill:${props.path}:${props.body.length}`,
})
</script>

<style scoped>
.skill-preview,
.preview-meta {
  display: flex;
  flex-direction: column;
}

.skill-preview {
  gap: var(--space-sm);
}

.preview-meta {
  gap: var(--space-2xs);
}

.path-row {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
}

.path-text,
.file-chip {
  font-family: var(--font-mono);
}

.path-text {
  min-inline-size: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  overflow-wrap: anywhere;
}

.path-row :deep(.path-copy) {
  position: static;
  flex: none;
}

.no-files {
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.file-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2xs);
  max-block-size: 7.5rem;
  overflow-y: auto;
}

.file-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  max-inline-size: 100%;
  padding: 2px var(--space-xs);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-control);
  background: var(--bg-surface);
  background-clip: padding-box;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  cursor: pointer;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out);
}

.file-chip span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-chip:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.file-chip:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: -1px;
}

.preview-body {
  padding-block-start: var(--space-xs);
  border-block-start: var(--border-width) solid var(--border-subtle);
}
</style>
