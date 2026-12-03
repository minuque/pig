<template>
  <div
    v-if="
      reconnecting || reconnectFailed || archived || (historyError && sessionId) || externalTurn
    "
    class="workbench-banners"
  >
    <Banner
      v-if="reconnecting || reconnectFailed"
      class="workbench-banner"
      :color="reconnectFailed ? 'danger' : 'warning'"
      size="s"
    >
      <div class="workbench-banner-row">
        <span>
          {{
            t(reconnectFailed ? "session.disconnectedFailed" : "session.disconnectedReconnecting")
          }}
        </span>

        <Button
          v-if="reconnectFailed"
          type="button"
          size="s"
          variant="secondary"
          @click="reconnectNow"
        >
          {{ t("session.reconnect") }}
        </Button>
      </div>
    </Banner>

    <Banner v-if="archived" class="workbench-banner" size="s">
      <div class="workbench-banner-row">
        <span>{{ t("session.archivedNotice") }}</span>

        <Button type="button" size="s" variant="secondary" @click="restore">
          {{ t("session.unarchive") }}
        </Button>
      </div>
    </Banner>

    <Banner v-if="historyError && sessionId" class="workbench-banner" color="danger" size="s">
      <div class="workbench-banner-row">
        <span>{{ t("session.historyRefreshFailed") }}</span>

        <Button type="button" size="s" variant="secondary" @click="retryHistory">
          {{ t("common.retry") }}
        </Button>
      </div>
    </Banner>

    <Banner v-if="externalTurn" class="workbench-banner" size="s">
      <template #icon><EyeIcon /></template>

      <div class="workbench-banner-row">
        <span>{{ t("session.externalTurnNotice") }}</span>

        <Button type="button" size="s" variant="secondary" @click="confirming = true">
          {{ t("session.takeover") }}
        </Button>
      </div>
    </Banner>
  </div>

  <AlertDialog v-model:open="confirming">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t("session.takeoverTitle") }}</AlertDialogTitle>
        <AlertDialogDescription>{{ t("session.takeoverBody") }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction @click="confirm">{{ t("session.takeoverConfirm") }}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { toastStatus } from "@pig/ui/toast"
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
import { EyeIcon } from "@components/icons/index.js"
import { errorMessage } from "@client/http.js"
import { useSession } from "@features/session/index.js"
import { archivedSessionIds, unarchiveSessions } from "@client/session-archives.js"

const { t } = useI18n()
const {
  sessionId,
  reconnecting,
  reconnectFailed,
  reconnectNow,
  historyError,
  retryHistory,
  externalTurn,
  takeover,
} = useSession()
const archived = computed(() => !!sessionId.value && archivedSessionIds.value.has(sessionId.value))
const confirming = ref(false)

function restore(): void {
  if (sessionId.value) void unarchiveSessions([sessionId.value])
}

function confirm() {
  void takeover().catch((error) => {
    toastStatus(errorMessage(error), { tone: "error" })
  })
}
</script>

<style scoped>
.workbench-banners {
  position: absolute;
  inset-block-start: var(--space-xs);
  inset-inline: var(--space-md);
  z-index: var(--z-sticky);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  pointer-events: none;
}

.workbench-banner {
  margin: 0;
  pointer-events: auto;
  box-shadow: var(--float-shadow);
}

.workbench-banner-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}
</style>
