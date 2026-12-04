<template>
  <Tooltip>
    <TooltipTrigger>
      <template #render="{ props: trigger }">
        <button
          v-if="part.kind === 'mention'"
          v-bind="trigger"
          type="button"
          class="chip inline-chip"
          @click="isDir ? fileOpener?.reveal(part.path) : fileOpener?.open({ path: part.path })"
        >
          <FolderIcon v-if="isDir" class="inline-chip-icon" aria-hidden="true" />
          <LanguageIcon
            v-else
            :language="mentionLanguage(part.path)"
            class="chip-lang-icon"
            aria-hidden="true"
          />
          <span class="inline-chip-label">{{ label }}</span>
        </button>

        <span v-else-if="part.kind === 'attachment'" v-bind="trigger" class="chip inline-chip">
          <LanguageIcon
            :language="mentionLanguage(part.name)"
            class="chip-lang-icon"
            aria-hidden="true"
          />
          <span class="inline-chip-label">{{ label }}</span>
        </span>

        <span v-else v-bind="trigger" class="chip inline-chip">
          <ZapIcon v-if="part.skill" class="inline-chip-icon" aria-hidden="true" />
          <SquareTerminalIcon v-else class="inline-chip-icon" aria-hidden="true" />
          <span class="inline-chip-label">{{ label }}</span>
        </span>
      </template>
    </TooltipTrigger>

    <TooltipContent side="top">{{ tip }}</TooltipContent>
  </Tooltip>
</template>

<script setup lang="ts">
import { computed, inject } from "vue"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { FolderIcon, SquareTerminalIcon, ZapIcon } from "@components/icons/index.js"
import LanguageIcon from "@components/icons/LanguageIcon.vue"
import { openFileKey } from "@features/transcript-view/index.js"
import { isDirectoryMentionPath, mentionLanguage } from "@utils/prompt-segments.js"

const props = defineProps<{
  part:
    | { kind: "mention"; path: string }
    | { kind: "command"; name: string; skill: boolean }
    | { kind: "attachment"; name: string; path?: string }
}>()
const fileOpener = inject(openFileKey, undefined)
const isDir = computed(
  () => props.part.kind === "mention" && isDirectoryMentionPath(props.part.path),
)
const label = computed(() => {
  if (props.part.kind === "mention") {
    return props.part.path.split("/").filter(Boolean).pop() ?? props.part.path
  }

  if (props.part.kind === "attachment") return props.part.name
  return props.part.skill ? `skill:${props.part.name}` : props.part.name
})
const tip = computed(() => {
  if (props.part.kind === "command") return `/${label.value}`
  return props.part.kind === "attachment" ? (props.part.path ?? props.part.name) : props.part.path
})
</script>

<style scoped>
.chip-lang-icon {
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
}
</style>
