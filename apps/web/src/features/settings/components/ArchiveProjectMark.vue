<template>
  <span v-if="icon" class="project-mark" :data-tone="project.tone" aria-hidden="true">
    <component :is="icon" class="size-icon-sm" />
  </span>

  <Badge v-else variant="soft" :color="project.tone" class="project-monogram">
    {{ project.monogram }}
  </Badge>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { PROJECT_ICONS } from "@components/icons/project-icons.js"
import { Badge } from "@pig/ui/badge"
import type { ArchiveProjectView } from "@features/settings/lib/archive-view.js"

const props = defineProps<{ project: ArchiveProjectView }>()
const icon = computed(() =>
  props.project.iconName ? PROJECT_ICONS[props.project.iconName] : undefined,
)
</script>

<style scoped>
.project-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: var(--radius-control);
  background-color: var(--tone-subtle);
  color: var(--tone-text);
}

.project-monogram {
  flex-shrink: 0;
}
</style>
