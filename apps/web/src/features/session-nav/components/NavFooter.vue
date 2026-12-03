<template>
  <div class="nav-footer">
    <DropdownMenu :modal="false">
      <DropdownMenuTrigger>
        <template #render="{ props: part }">
          <Button
            v-bind="part"
            class="footer-profile"
            type="button"
            size="m"
            variant="ghost"
            color="neutral"
            :aria-label="t('nav.profileMenu')"
          >
            <span class="footer-logo-wrap">
              <span class="footer-peek">
                <img
                  class="footer-logo"
                  :class="{ 'is-brand': !customAvatar }"
                  :src="avatar"
                  width="22"
                  height="22"
                  alt=""
                  aria-hidden="true"
                />
              </span>

              <span v-if="pending" class="footer-dot" :aria-label="t('update.newVersion')" />
            </span>

            <span class="footer-name">{{ displayName }}</span>
          </Button>
        </template>
      </DropdownMenuTrigger>

      <DropdownMenuContent side="top" align="start" :side-offset="4">
        <DropdownMenuItem @select.prevent="toggle">
          <component :is="currentScheme.icon" :size="14" />
          {{ t("settings.appearance") }}
          <span class="profile-value">{{ currentScheme.label }}</span>
        </DropdownMenuItem>

        <DropdownMenuItem @select.prevent="toggleLocale">
          <GlobeIcon />
          {{ t("settings.language") }}
          <span class="profile-value">{{ currentLocale }}</span>
        </DropdownMenuItem>

        <template v-if="supported">
          <DropdownMenuSeparator />

          <DropdownMenuItem v-if="phase === 'ready'" @select="install()">
            <RotateCwIcon />
            {{ t("update.restartTo", { version: state?.latest ?? "" }) }}
          </DropdownMenuItem>

          <DropdownMenuItem v-else :disabled="busy" @select.prevent="check()">
            <RotateCwIcon :class="{ 'is-spinning': phase === 'checking' }" />
            {{ t("update.checkForUpdates") }}
            <span class="profile-value">{{ checkValue }}</span>
          </DropdownMenuItem>

          <DropdownMenuItem @select="openSettings('about')">
            <InfoIcon />
            {{ t("update.about") }}
            <span class="profile-value">v{{ state?.version }}</span>
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>

    <IconButton
      class="footer-btn"
      type="button"
      size="m"
      variant="ghost"
      :aria-label="t('nav.settings')"
      @click="emit('settings')"
    >
      <SettingsIcon class="size-icon-lg" />
    </IconButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { Button, IconButton } from "@pig/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@pig/ui/dropdown-menu"
import { userPreferences } from "@client/preferences.js"
import { useI18n } from "@i18n/index.js"
import {
  GlobeIcon,
  InfoIcon,
  MoonIcon,
  RotateCwIcon,
  SettingsIcon,
  SunIcon,
} from "@components/icons/index.js"
import { useAppUpdate, useGeneralPrefs, useSettingsDialog } from "@features/settings/index.js"
import { useColorScheme } from "@features/theme/index.js"

const emit = defineEmits<{
  settings: []
}>()
const { t } = useI18n()
const { isDark, toggle } = useColorScheme()
const { locale, userName, setLocale } = useGeneralPrefs()
const displayName = computed(() => userName.value.trim() || "Pig")
const customAvatar = computed(() => userPreferences.value.userAvatar)
const avatar = computed(() => customAvatar.value || "/icon-192.png")
const currentScheme = computed(() =>
  isDark.value
    ? { label: t("settings.schemeDark"), icon: MoonIcon }
    : { label: t("settings.schemeLight"), icon: SunIcon },
)
const currentLocale = computed(() => (locale.value === "en" ? "English" : "中文"))
const { openSettings } = useSettingsDialog()
const { state, supported, phase, busy, pending, check, install } = useAppUpdate()
const checkValue = computed(() => {
  if (phase.value === "checking") return t("update.menuChecking")

  if (phase.value === "downloading") return `${Math.floor(state.value?.progress ?? 0)}%`

  if (phase.value === "latest") return t("update.menuLatest")
  return phase.value === "error" ? t("update.menuFailed") : ""
})

function toggleLocale() {
  setLocale(locale.value === "en" ? "zh-CN" : "en")
}
</script>

<style scoped>
.nav-footer {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
  padding: var(--space-xs) var(--space-xs);
}

.footer-profile[data-tone] {
  flex: 1;
  justify-content: flex-start;
  gap: var(--space-xs);
  min-width: 0;
  margin: 0;
  padding-inline: var(--space-2xs) var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-normal);
}

.footer-profile[data-tone]:hover,
.footer-profile[data-tone][data-open] {
  color: var(--fg);
}

.footer-logo-wrap {
  position: relative;
  display: block;
  flex: none;
}

.footer-dot {
  position: absolute;
  inset-block-start: -1px;
  inset-inline-end: -1px;
  inline-size: var(--space-xs);
  block-size: var(--space-xs);
  border: 2px solid var(--sidebar);
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--accent-solid);
  animation: fade-in var(--duration-normal) var(--ease-out) both;
}

.footer-logo {
  display: block;
  flex: none;
  width: calc(var(--control-xs) - 2px);
  height: calc(var(--control-xs) - 2px);
  border-radius: calc((var(--control-xs) - 2px) * 0.22);
  object-fit: cover;
  transition: transform var(--duration-fast) var(--ease-out);
}

.footer-peek {
  display: block;
  overflow: hidden;
  border-radius: calc((var(--control-xs) - 2px) * 0.22);
}

.footer-logo.is-brand {
  transform-origin: 30% 100%;
}

.footer-profile:hover .footer-logo:not(.is-brand),
.footer-profile:focus-visible .footer-logo:not(.is-brand) {
  transform: scale(1.06) rotate(-3deg);
}

.footer-profile:hover .footer-logo.is-brand,
.footer-profile:focus-visible .footer-logo.is-brand {
  animation: brand-peek var(--duration-peek) both;
}

.profile-value {
  margin-inline-start: auto;
  padding-inline-start: var(--space-md);
  color: var(--fg-secondary);
}

.footer-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .footer-profile:hover .footer-logo,
  .footer-profile:focus-visible .footer-logo {
    transform: none;
    animation: none;
  }

  .footer-dot {
    animation: none;
  }
}
</style>
