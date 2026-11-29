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

              <p v-if="status" class="desc" :data-error="phase === 'error' || undefined">
                {{ status }}
              </p>
            </div>
          </div>

          <template v-if="supported">
            <Button
              v-if="state?.manual && phase === 'available'"
              variant="secondary"
              color="neutral"
              size="m"
            >
              <template #render="{ props: part }">
                <a v-bind="part" :href="releaseUrl" target="_blank" rel="noreferrer">
                  <ArrowUpRightIcon class="size-icon-sm" />
                  {{ t("update.downloadVersion", { version: state.latest ?? "" }) }}
                </a>
              </template>
            </Button>

            <Button
              v-else
              type="button"
              size="m"
              :variant="phase === 'ready' ? 'solid' : 'secondary'"
              :color="phase === 'ready' ? 'accent' : 'neutral'"
              :disabled="busy"
              @click="act"
            >
              <Spinner v-if="busy" size="s" />
              <RotateCwIcon v-else-if="phase === 'ready'" class="size-icon-sm" />
              {{ actionLabel }}
            </Button>
          </template>
        </CardRow>

        <CardRow v-if="supported && state" id="setting-auto-update" class="row">
          <div class="copy">
            <h3 class="label">{{ t("update.auto") }}</h3>
            <p class="desc">
              {{ state.manual ? t("update.autoHintManual") : t("update.autoHint") }}
            </p>
          </div>

          <Switch
            :aria-label="t('update.auto')"
            :model-value="state.auto"
            @update:model-value="setAuto"
          />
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
      </CardList>
    </section>

    <section v-if="entries.length" id="setting-changelog" class="group">
      <h2 class="group-title">{{ t("update.changelog") }}</h2>

      <CardList>
        <Collapsible
          v-for="(entry, index) in entries"
          :key="entry.version"
          :default-open="entry.version === version || (index === 0 && !hasCurrent)"
        >
          <CardRow class="row log-row">
            <CollapsibleTrigger>
              <template #render="{ props: part }">
                <button v-bind="part" type="button" class="log-trigger">
                  <span class="label">v{{ entry.version }}</span>
                  <Badge v-if="entry.version === version" color="accent">
                    {{ t("update.current") }}
                  </Badge>
                  <span class="log-date">{{ entry.date }}</span>
                  <ChevronDownIcon class="size-icon-sm log-chevron" />
                </button>
              </template>
            </CollapsibleTrigger>

            <CollapsibleContent>
              <div class="log-body">
                <section v-for="section in entry.sections" :key="section.title" class="log-section">
                  <h4 class="log-kind">{{ section.title }}</h4>

                  <ul class="log-items">
                    <li v-for="item in section.items" :key="item">{{ item }}</li>
                  </ul>
                </section>
              </div>
            </CollapsibleContent>
          </CardRow>
        </Collapsible>
      </CardList>
    </section>

    <section class="group">
      <h2 class="group-title">{{ t("update.feedback") }}</h2>

      <CardList>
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
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { Badge } from "@pig/ui/badge"
import { Button } from "@pig/ui/button"
import { CardList, CardRow } from "@pig/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { Link } from "@pig/ui/link"
import { Spinner } from "@pig/ui/spinner"
import { Switch } from "@pig/ui/switch"
import { ArrowUpRightIcon, ChevronDownIcon, RotateCwIcon } from "@components/icons/index.js"
import { useI18n } from "@i18n/index.js"
import { useAppUpdate } from "@features/settings/hooks/use-app-update.js"
import { updatePreferences } from "@client/preferences.js"
import { useGeneralPrefs } from "@features/settings/hooks/use-general-prefs.js"
import { useSettingsDialog } from "@features/settings/hooks/use-settings-dialog.js"
import { parseChangelog } from "@features/settings/lib/changelog.js"
import changelogZh from "../../../../../../CHANGELOG.md?raw"
import changelogEn from "../../../../../../CHANGELOG.en.md?raw"

const REPO = "https://github.com/minuque/pig"
const { t } = useI18n()
const { locale } = useGeneralPrefs()
const { state, supported, phase, busy, status, releaseUrl, check, download, install, setAuto } =
  useAppUpdate()
const version = computed(() => state.value?.version ?? __PIG_VERSION__)
const entries = computed(() => parseChangelog(locale.value === "en" ? changelogEn : changelogZh))
const hasCurrent = computed(() => entries.value.some((entry) => entry.version === version.value))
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
  inline-size: 40px;
  block-size: 40px;
}

.desc[data-error] {
  color: var(--danger-text);
}

.log-row {
  display: block;
  padding-block: 0;
}

.log-trigger {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  inline-size: 100%;
  padding-block: var(--space-sm);
  text-align: start;
}

.log-date {
  margin-inline-start: auto;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.log-chevron {
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.log-trigger[data-panel-open] .log-chevron {
  transform: rotate(180deg);
}

.log-trigger:hover .log-chevron {
  color: var(--fg);
}

.log-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding-block-end: var(--space-md);
}

.log-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}

.log-kind {
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-meta--line-height);
}

.log-items {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  margin: 0;
  padding-inline-start: var(--space-md);
  color: var(--fg);
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  list-style: disc;
}

.links {
  display: flex;
  gap: var(--space-md);
  font-size: var(--text-body);
}

@media (prefers-reduced-motion: reduce) {
  .log-chevron {
    transition: none;
  }
}
</style>
