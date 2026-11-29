<template>
  <HoverCardTrigger :controller="controller">
    <template #render="{ props: part }">
      <button
        v-bind="part"
        type="button"
        class="fork-mark"
        :aria-label="t('session.forkedFrom', { title: parent.title })"
        @click.prevent.stop="emit('open', parent.id)"
        @pointerdown.stop
        @pointerenter="emit('hover', true)"
        @pointerleave="emit('hover', false)"
      >
        <GitForkIcon class="size-icon" />
      </button>
    </template>
  </HoverCardTrigger>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import { HoverCardTrigger, type HoverCardController } from "@pig/ui/hover-card"
import { GitForkIcon } from "@components/icons/index.js"
import type { SidebarParentSession } from "@features/session-nav/type.js"

defineProps<{ parent: SidebarParentSession; controller: HoverCardController }>()

const emit = defineEmits<{ open: [id: string]; hover: [hovering: boolean] }>()
const { t } = useI18n()
</script>

<style scoped>
.fork-mark {
  display: grid;
  flex: none;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--fg-muted);
  cursor: pointer;
  transition: color var(--duration-fast) var(--ease-out);
}

.fork-mark:hover,
.fork-mark[data-open] {
  color: var(--accent-text);
}
</style>
