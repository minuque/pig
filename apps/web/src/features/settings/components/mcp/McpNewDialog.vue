<template>
  <Dialog v-model:open="open">
    <DialogContent class="new-dialog" align="start" max-width="min(88vw, 36rem)">
      <DialogTitle>{{ t("settings.mcp.newServer") }}</DialogTitle>

      <McpServerForm
        v-if="open"
        class="new-form"
        :state="state"
        :scope="scope"
        @saved="onSaved"
        @cancel="open = false"
      />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import McpServerForm from "@features/settings/components/mcp/McpServerForm.vue"
import type { McpState } from "@features/settings/hooks/use-mcp.js"
import { useI18n } from "@i18n/index.js"
import { Dialog, DialogContent, DialogTitle } from "@pig/ui/dialog"

defineProps<{ state: McpState; scope: string }>()

const emit = defineEmits<{ saved: [name: string] }>()
const open = defineModel<boolean>("open", { required: true })
const { t } = useI18n()

function onSaved(name: string) {
  open.value = false
  emit("saved", name)
}
</script>

<style scoped>
.new-form {
  margin-block-start: var(--space-md);
}
</style>
