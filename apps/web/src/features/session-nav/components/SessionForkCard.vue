<template>
  <HoverCard :controller="controller">
    <HoverCardContent side="top" align="center" max-width="20rem" class="fork-card">
      <button
        type="button"
        class="fork-row"
        :aria-label="t('session.forkedFrom', { title: parent.title })"
        @click="openParent"
      >
        <ProjectIcon v-if="parent.cwd" class="fork-mono" :path="parent.cwd" fallback="monogram" />
        <span class="fork-title">{{ parent.title }}</span>
        <span class="fork-time">{{ formatRelativeTime(parent.updatedAt) }}</span>
      </button>
    </HoverCardContent>
  </HoverCard>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import { HoverCard, HoverCardContent, type HoverCardController } from "@pig/ui/hover-card"
import ProjectIcon from "@features/session-nav/components/ProjectIcon.vue"
import { formatRelativeTime } from "@features/session-nav/lib/format.js"
import type { SidebarParentSession } from "@features/session-nav/type.js"

const props = defineProps<{ parent: SidebarParentSession; controller: HoverCardController }>()

const emit = defineEmits<{ open: [id: string] }>()
const { t } = useI18n()

function openParent() {
  props.controller.close()
  emit("open", props.parent.id)
}
</script>

<style scoped>
.fork-card {
  inline-size: 20rem;
  padding: var(--space-2xs);
}

.fork-row {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  inline-size: 100%;
  padding: var(--space-2xs) var(--space-xs);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--fg-secondary);
  text-align: start;
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-out);
}

.fork-row:hover {
  color: var(--fg);
}

.fork-row:focus-visible {
  outline: 2px solid var(--focus-color);
  outline-offset: -2px;
}

.fork-mono[data-tone] {
  justify-content: center;
  inline-size: var(--icon-md);
  block-size: var(--icon-md);
  padding: 0;
  border-radius: var(--radius-min);
  font-size: calc(var(--text-body) - 6px);
  font-weight: var(--font-weight-bold);
  line-height: 1;
}

.fork-title {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: inherit;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fork-time {
  flex: none;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition: color var(--duration-fast) var(--ease-out);
}

.fork-row:hover .fork-time {
  color: var(--fg-secondary);
}
</style>
