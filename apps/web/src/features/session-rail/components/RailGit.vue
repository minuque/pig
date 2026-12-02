<template>
  <div class="git-row">
    <GitBranchIcon class="git-icon" aria-hidden="true" />
    <OverflowTooltip class="git-branch" :text="git.branch" />

    <Tooltip v-if="git.base">
      <TooltipTrigger>
        <template #render="{ props: part }">
          <span v-bind="part" class="git-sync" tabindex="0">
            ↑{{ git.ahead }} ↓{{ git.behind }}
          </span>
        </template>
      </TooltipTrigger>

      <TooltipContent>
        {{ t("rail.gitAheadBehind", { base: git.base, ahead: git.ahead, behind: git.behind }) }}
      </TooltipContent>
    </Tooltip>
  </div>

  <div class="git-row">
    <template v-if="git.files.length">
      <span class="git-count">{{ t("rail.gitFiles", { count: git.files.length }) }}</span>

      <span v-if="totals.lines" class="git-churn" aria-hidden="true">
        <i class="git-added-bar" :style="{ flexGrow: totals.added }" />
        <i class="git-deleted-bar" :style="{ flexGrow: totals.deleted }" />
      </span>

      <span v-if="totals.lines" class="git-counts">
        <span class="git-added">+{{ totals.added }}</span>
        <span class="git-deleted">−{{ totals.deleted }}</span>
      </span>
    </template>

    <span v-else>{{ t("rail.gitClean") }}</span>
  </div>
</template>

<script setup lang="ts">
import type { GitDiff } from "@/types/common-type.js"
import { useI18n } from "@i18n/index.js"
import { GitBranchIcon } from "@components/icons/index.js"
import { OverflowTooltip, Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

defineProps<{
  git: GitDiff
  totals: { added: number; deleted: number; lines: number }
}>()
const { t } = useI18n()
</script>

<style scoped>
.git-row {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  min-block-size: var(--control-sm);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  white-space: nowrap;
}

.git-icon {
  flex-shrink: 0;
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
}

.git-branch {
  min-inline-size: 0;
  overflow: hidden;
  color: var(--fg);
  font-family: var(--font-mono);
  text-overflow: ellipsis;
  text-autospace: no-autospace;
  text-spacing-trim: space-all;
}

.git-sync,
.git-counts {
  display: flex;
  flex-shrink: 0;
  gap: var(--space-2xs);
  margin-inline-start: auto;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.git-sync:focus-visible {
  outline: none;
  border-radius: var(--radius-min);
  box-shadow: var(--focus-ring);
}

.git-count {
  flex-shrink: 0;
  color: var(--fg);
}

.git-churn {
  display: flex;
  flex: 1;
  gap: 1px;
  min-inline-size: var(--space-lg);
  block-size: var(--space-2xs);
  overflow: hidden;
  border-radius: var(--radius-pill);
  corner-shape: round;
}

.git-added-bar {
  background: var(--success-text);
}

.git-deleted-bar {
  background: var(--danger-text);
}

.git-added {
  color: var(--success-text);
}

.git-deleted {
  color: var(--danger-text);
}
</style>
