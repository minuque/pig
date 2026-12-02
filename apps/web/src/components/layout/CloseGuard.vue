<template>
  <AlertDialog v-model:open="open">
    <AlertDialogContent class="close-dialog">
      <AlertDialogHeader>
        <AlertDialogTitle>{{ copy.title }}</AlertDialogTitle>
        <AlertDialogDescription>{{ copy.body }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

        <AlertDialogAction color="danger" @click="confirm">{{ copy.action }}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, watch } from "vue"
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
import {
  confirmIfRunning,
  setGuardRunning,
  useCloseGuardState,
} from "@components/layout/hooks/use-close-guard.js"

const props = defineProps<{ hasRunningSessions: boolean }>()
const bridge = window.pigDesktop?.window
const { t } = useI18n()
const { pending } = useCloseGuardState()
const open = computed({
  get: () => pending.value !== undefined,
  set: (value) => {
    if (!value) pending.value = undefined
  },
})
const copy = computed(() =>
  pending.value?.kind === "install"
    ? {
        title: t("window.installTitle"),
        body: t("window.installBody"),
        action: t("update.restart"),
      }
    : { title: t("window.closeTitle"), body: t("window.closeBody"), action: t("window.close") },
)

function confirm() {
  const action = pending.value
  pending.value = undefined
  action?.run()
}

watch(
  () => props.hasRunningSessions,
  (running) => {
    setGuardRunning(running)
    bridge?.setCloseGuard(running)
  },
  { immediate: true },
)

if (bridge) {
  onScopeDispose(
    bridge.onCloseRequested(() =>
      confirmIfRunning({ kind: "close", run: () => bridge.forceClose() }),
    ),
  )
  onScopeDispose(() => bridge.setCloseGuard(false))
}

onScopeDispose(() => setGuardRunning(false))
</script>

<style scoped>
@media (min-width: 640px) {
  .close-dialog {
    max-inline-size: 28rem;
  }
}
</style>
