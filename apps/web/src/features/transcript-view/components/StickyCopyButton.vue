<template>
  <div class="copy-pin">
    <ControlBackdrop class="copy-backdrop"><CopyButton :text="text" /></ControlBackdrop>
  </div>
</template>

<script setup lang="ts">
import ControlBackdrop from "@features/transcript-view/components/ControlBackdrop.vue"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"

defineProps<{ text: string }>()
</script>

<style scoped>
.copy-pin {
  position: sticky;
  top: 0;
  left: 0;
  flex: none;
  height: 0;
}

.copy-pin .copy-backdrop {
  position: absolute;
  top: calc(var(--space-2xs) - var(--space-xs));
  inset-inline-end: calc(var(--space-2xs) - var(--space-sm) - 22px);
}
</style>
