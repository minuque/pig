<template>
  <AlertDialog :open="Boolean(row)" @update:open="!$event && emit('close')">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{ t("settings.workspaces.deleteTitle", { name: shown?.name ?? "" }) }}
        </AlertDialogTitle>

        <AlertDialogDescription>
          {{
            withSessions || !shown?.count
              ? t("settings.workspaces.deleteBody")
              : t("settings.workspaces.hideBody")
          }}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <Field v-if="shown?.count" class="with-sessions">
        <Checkbox v-model="withSessions" size="s" :disabled="shown.running" />

        <div class="with-sessions-copy">
          <FieldLabel>
            {{
              shown.archived
                ? t("settings.workspaces.deleteSessionsArchived", {
                    count: shown.count,
                    archived: shown.archived,
                  })
                : t("settings.workspaces.deleteSessions", { count: shown.count })
            }}
          </FieldLabel>

          <FieldDescription v-if="shown.running">
            {{ t("settings.workspaces.deleteRunning") }}
          </FieldDescription>
        </div>
      </Field>

      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

        <AlertDialogAction color="danger" @click="emit('confirm', withSessions)">
          {{ t("settings.workspaces.delete") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from "vue"
import type { WorkspaceRow } from "@features/settings/lib/workspaces-view.js"
import { useI18n } from "@i18n/index.js"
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
import { Checkbox } from "@pig/ui/checkbox"
import { Field, FieldDescription, FieldLabel } from "@pig/ui/field"

const props = defineProps<{ row: WorkspaceRow | undefined }>()
const emit = defineEmits<{ close: []; confirm: [withSessions: boolean] }>()
const { t } = useI18n()
const withSessions = ref(false)
const shown = shallowRef<WorkspaceRow>()

watch(
  () => props.row,
  (row) => {
    if (!row) return
    shown.value = row
    withSessions.value = false
  },
)
</script>

<style scoped>
.with-sessions {
  display: flex;
  align-items: flex-start;
  gap: var(--space-xs);
}

.with-sessions-copy {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}
</style>
