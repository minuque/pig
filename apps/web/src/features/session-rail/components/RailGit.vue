<template>
  <ul v-if="files.length" class="git-files">
    <li v-for="file in files" :key="file.path" class="git-file">
      <OverflowTooltip class="git-path" :text="file.path" />

      <span v-if="file.untracked" class="git-note">{{ t("rail.gitUntracked") }}</span>

      <span v-else-if="file.added !== null" class="git-counts">
        <span class="git-added">+{{ file.added }}</span>
        <span class="git-deleted">−{{ file.deleted }}</span>
      </span>
    </li>
  </ul>

  <p v-else class="git-clean">{{ t("rail.gitClean") }}</p>
</template>

<script setup lang="ts">
import type { GitDiffFile } from "@/types/common-type.js"
import { useI18n } from "@i18n/index.js"
import { OverflowTooltip } from "@pig/ui/tooltip"

defineProps<{ files: readonly GitDiffFile[] }>()
const { t } = useI18n()
</script>

<style scoped>
.git-clean {
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.git-files {
  display: flex;
  flex-direction: column;
  margin: var(--space-2xs) 0 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  text-autospace: no-autospace;
  text-spacing-trim: space-all;
}

.git-file {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  min-block-size: var(--control-xs);
}

.git-path {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  color: var(--fg);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.git-counts {
  display: flex;
  flex-shrink: 0;
  gap: var(--space-2xs);
  font-variant-numeric: tabular-nums;
}

.git-added {
  color: var(--success-text);
}

.git-deleted {
  color: var(--danger-text);
}

.git-note {
  flex-shrink: 0;
  color: var(--fg-secondary);
}
</style>
