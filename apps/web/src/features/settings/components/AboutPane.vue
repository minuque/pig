<template>
  <section class="pane">
    <section class="group">
      <h2 class="group-title">{{ t("settings.about") }}</h2>

      <CardList>
        <CardRow class="row">
          <div class="identity">
            <img class="identity-logo" src="/icon-192.png" width="40" height="40" alt="" />

            <div class="copy">
              <div class="title">
                <h3 class="label">pig v{{ version }}</h3>
                <Badge color="neutral">Beta</Badge>
              </div>

              <p
                v-if="supported || status"
                class="desc about-status"
                :data-error="phase === 'error' || undefined"
              >
                {{ status }}
              </p>
            </div>
          </div>

          <Button
            v-if="supported"
            type="button"
            size="m"
            class="update-action"
            :variant="phase === 'ready' ? 'solid' : 'secondary'"
            :color="phase === 'ready' ? 'accent' : 'neutral'"
            :disabled="busy"
            @click="act"
          >
            <Spinner v-if="busy" size="s" />
            <RotateCwIcon v-else-if="phase === 'ready'" class="size-icon-sm" />
            {{ actionLabel }}
          </Button>
        </CardRow>

        <CardRow v-if="supported && state" id="setting-auto-update" class="row">
          <div class="copy">
            <h3 class="label">{{ t("update.auto") }}</h3>
            <p class="desc">{{ t("update.autoHint") }}</p>
          </div>

          <Switch
            :aria-label="t('update.auto')"
            :model-value="state.auto"
            @update:model-value="setAuto"
          />
        </CardRow>

        <CardRow id="setting-changelog" class="row">
          <div class="copy">
            <h3 class="label">{{ t("update.changelog") }}</h3>
          </div>

          <Button
            type="button"
            variant="secondary"
            color="neutral"
            size="m"
            @click="changelogOpen = true"
          >
            {{ t("update.viewChangelog") }}
          </Button>
        </CardRow>

        <CardRow id="setting-onboarding" class="row">
          <div class="copy">
            <h3 class="label">{{ t("onboarding.reopen") }}</h3>
            <p class="desc">{{ t("onboarding.reopenHint") }}</p>
          </div>

          <Button type="button" variant="secondary" color="neutral" size="m" @click="reopen">
            {{ t("onboarding.reopenAction") }}
          </Button>
        </CardRow>

        <CardRow class="row">
          <div class="copy">
            <h3 class="label">GitHub</h3>
            <p class="desc">{{ t("update.license") }}</p>
          </div>

          <div class="links">
            <Link :href="`${REPO}/issues/new`" target="_blank">{{ t("update.reportIssue") }}</Link>
            <Link :href="REPO" target="_blank">GitHub</Link>
          </div>
        </CardRow>
      </CardList>
    </section>

    <ChangelogDialog v-model:open="changelogOpen" />
  </section>
</template>

<script setup lang="ts">
import { computed, shallowRef } from "vue"
import { Badge } from "@pig/ui/badge"
import { Button } from "@pig/ui/button"
import { CardList, CardRow } from "@pig/ui/card"
import { Link } from "@pig/ui/link"
import { Spinner } from "@pig/ui/spinner"
import { Switch } from "@pig/ui/switch"
import { RotateCwIcon } from "@components/icons/index.js"
import { useI18n } from "@i18n/index.js"
import { useAppUpdate } from "@features/settings/hooks/use-app-update.js"
import { updatePreferences } from "@client/preferences.js"
import { useSettingsDialog } from "@features/settings/hooks/use-settings-dialog.js"
import ChangelogDialog from "@features/settings/components/ChangelogDialog.vue"

const REPO = "https://github.com/minuque/pig"
const { t } = useI18n()
const { state, supported, phase, busy, status, check, download, install, setAuto } = useAppUpdate()
const version = computed(() => state.value?.version ?? __PIG_VERSION__)
const changelogOpen = shallowRef(false)
const actionLabel = computed(() => {
  const latest = state.value?.latest ?? ""

  switch (phase.value) {
    case "checking":
      return t("update.menuChecking")
    case "downloading":
      return `${Math.floor(state.value?.progress ?? 0)}%`
    case "ready":
      return t("update.restart")
    case "available":
      return t("update.updateTo", { version: latest })
    case "error":
      return t("update.retry")
    default:
      return t("update.checkForUpdates")
  }
})

const { closeSettings } = useSettingsDialog()

function reopen() {
  closeSettings()
  updatePreferences({ onboarded: false })
}

function act() {
  if (phase.value === "ready") void install()
  else if (phase.value === "available") void download()
  else void check()
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.identity {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-width: 0;
}

.identity-logo {
  flex: none;
  inline-size: var(--control-lg);
  block-size: var(--control-lg);
}

.desc[data-error] {
  color: var(--danger-text);
}

.about-status {
  min-block-size: 1lh;
}

.update-action {
  min-inline-size: 8.5rem;
  font-variant-numeric: tabular-nums;
}

.links {
  display: flex;
  gap: var(--space-md);
  font-size: var(--text-body);
}
</style>
