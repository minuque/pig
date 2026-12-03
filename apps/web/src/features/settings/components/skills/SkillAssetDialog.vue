<template>
  <Dialog v-model:open="open">
    <DialogContent
      v-if="file"
      class="asset-dialog"
      align="start"
      max-width="min(88vw, 48rem)"
      initial-focus="content"
    >
      <div class="asset-head">
        <DialogTitle class="asset-title">{{ file }}</DialogTitle>
        <DialogDescription class="asset-meta">{{ meta }}</DialogDescription>
      </div>

      <FileTextView
        :source="skillPath"
        :file="file"
        :read="(name) => state.readAsset(skillPath, name)"
        @meta="meta = $event"
      />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import FileTextView from "@features/settings/components/FileTextView.vue"
import type { SkillsState } from "@features/settings/hooks/use-skills.js"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@pig/ui/dialog"

const props = defineProps<{
  state: SkillsState
  skillPath: string
  file: string | undefined
}>()
const emit = defineEmits<{ close: [] }>()
const meta = ref("")
const open = computed({
  get: () => Boolean(props.file),
  set: (next: boolean) => {
    if (!next) emit("close")
  },
})
</script>

<style scoped>
.asset-dialog {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.asset-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}

.asset-title {
  padding-inline-end: var(--control-md);
  font-family: var(--font-mono);
  overflow-wrap: anywhere;
}

.asset-meta {
  min-block-size: calc(var(--text-meta) * var(--text-meta--line-height));
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}
</style>
