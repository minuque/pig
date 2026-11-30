<template>
  <component
    :is="PROJECT_ICONS[choice.name]"
    v-if="choice"
    class="project-glyph"
    :data-tone="projectIconTone(choice.color)"
    aria-hidden="true"
  />

  <svg
    v-else-if="fallback === 'monogram'"
    class="project-monogram"
    viewBox="0 0 16 16"
    :data-tone="monogramColor"
    aria-hidden="true"
  >
    <text
      x="8"
      y="10.8"
      text-anchor="middle"
      fill="currentColor"
      font-size="8.25"
      font-weight="700"
      :textLength="[...monogram].length === 1 ? 6 : 12"
      lengthAdjust="spacingAndGlyphs"
    >
      {{ monogram }}
    </text>
  </svg>

  <FolderIcon v-else aria-hidden="true" />
</template>

<script setup lang="ts">
import { computed } from "vue"
import { FolderIcon } from "@components/icons/index.js"
import { PROJECT_ICONS } from "@components/icons/project-icons.js"
import { projectMonogram, workspaceName } from "@features/session-nav/lib/format.js"
import { projectIconColorOf, projectIconTone } from "@features/session-nav/lib/project-prefs.js"
import { useProjectPrefs } from "@features/session-nav/hooks/use-project-prefs.js"

const props = withDefaults(
  defineProps<{
    path?: string | undefined
    fallback?: "folder" | "monogram"
  }>(),
  { path: undefined, fallback: "folder" },
)
const { iconOf } = useProjectPrefs()
const choice = computed(() => iconOf(props.path))
const monogramColor = computed(() => projectIconTone(projectIconColorOf(props.path ?? "")))
const monogram = computed(() => projectMonogram(workspaceName(props.path ?? "")))
</script>

<style scoped>
.project-glyph[data-tone] {
  color: var(--tone-text);
}

:where(.project-monogram) {
  flex: none;
  inline-size: var(--icon-md);
  block-size: var(--icon-md);
  border-radius: var(--radius-min);
  background-color: var(--tone-subtle);
  color: var(--tone-text);
  font-family: var(--font-mono);
  user-select: none;
}
</style>
