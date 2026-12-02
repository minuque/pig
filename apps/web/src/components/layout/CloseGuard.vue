<template>
  <AlertDialog v-if="bridge" v-model:open="open">
    <AlertDialogContent class="close-dialog">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("window.closeTitle") }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t("window.closeBody") }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

        <AlertDialogAction color="danger" @click="bridge.forceClose()">
          {{ t("window.close") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { onScopeDispose, ref, watch } from "vue"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@pig/ui/alert-dialog"
import { useI18n } from "@i18n/index.js"

const props = defineProps<{ hasRunningSessions: boolean }>()
const bridge = window.pigDesktop?.window
const { t } = useI18n()
const open = ref(false)

watch(
  () => props.hasRunningSessions,
  (running) => bridge?.setCloseGuard(running),
  { immediate: true },
)

if (bridge) {
  onScopeDispose(bridge.onCloseRequested(() => (open.value = true)))
  onScopeDispose(() => bridge.setCloseGuard(false))
}
</script>

<style scoped>
@media (min-width: 640px) {
  .close-dialog {
    max-inline-size: 28rem;
  }
}
</style>
