<template>
  <AlertDialog :open="Boolean(row)" @update:open="!$event && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("settings.workspaces.deleteTitle", { name: shown?.name ?? "" }) }}
        </AlertDialogTitle>

        <AlertDialogDescription>
          {{ t("settings.workspaces.deleteBody") }}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

        <Tooltip :disabled="!hint">
          <TooltipTrigger>
            <template #render="{ props: part }">
              <Button
                v-bind="part"
                v-hold="hold"
                type="button"
                color="danger"
                class="hold-delete"
                @click="onClick"
              >
                {{ t("settings.workspaces.delete") }}
              </Button>
            </template>
          </TooltipTrigger>

          <TooltipContent>{{ hint }}</TooltipContent>
        </Tooltip>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch, type Directive } from "vue"
import { bindHold } from "@ui-sdk/core"
import type { WorkspaceRow } from "@features/settings/lib/workspaces-view.js"
import { useI18n } from "@i18n/index.js"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@pig/ui/alert-dialog"
import { Button } from "@pig/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

const HOLD_MS = 1500
const props = defineProps<{ row: WorkspaceRow | undefined }>()
const emit = defineEmits<{ close: []; confirm: [withSessions: boolean] }>()
const { t } = useI18n()
const shown = shallowRef<WorkspaceRow>()
const holdable = computed(() => Boolean(shown.value?.count) && !shown.value?.running)
let held = false

const hint = computed(() => {
  const row = shown.value

  if (!row?.count) return ""

  if (row.running) return t("settings.workspaces.deleteRunning")
  return row.archived
    ? t("settings.workspaces.holdBodyArchived", { count: row.count, archived: row.archived })
    : t("settings.workspaces.holdBody", { count: row.count })
})

function onClick() {
  if (held) return
  emit("confirm", false)
}

watch(
  () => props.row,
  (row) => {
    if (row) shown.value = row
  },
)

const hold: Parameters<typeof bindHold>[1] = {
  delay: HOLD_MS,
  disabled: () => !holdable.value,
  onPress: () => {
    held = false
  },
  onHold: () => {
    held = true
    emit("confirm", true)
  },
}
const unbinds = new WeakMap<HTMLElement, () => void>()
const vHold: Directive<HTMLElement, typeof hold> = {
  mounted: (el, { value }) => void unbinds.set(el, bindHold(el, value)),
  unmounted: (el) => unbinds.get(el)?.(),
}
</script>

<style scoped>
.hold-delete {
  background-image: linear-gradient(var(--overlay), var(--overlay));
  background-repeat: no-repeat;
  background-size: 0% 100%;
}

.hold-delete[data-holding] {
  background-size: 100% 100%;
  transition: background-size calc(var(--duration-slower) * 3) linear;
}

@media (prefers-reduced-motion: reduce) {
  .hold-delete[data-holding] {
    transition: none;
  }
}
</style>
