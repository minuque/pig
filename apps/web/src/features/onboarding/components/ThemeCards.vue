<template>
  <RadioCards
    class="onboarding-themes"
    :model-value="scheme"
    columns="repeat(3, minmax(0, 1fr))"
    :aria-label="t('onboarding.themeLabel')"
    @update:model-value="(value) => switchScheme(value as ColorScheme)"
  >
    <RadioCardsItem v-for="choice in choices" :key="choice.id" :value="choice.id">
      <component :is="choice.icon" class="size-icon-lg" aria-hidden="true" />
      {{ choice.label }}
    </RadioCardsItem>
  </RadioCards>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { RadioCards, RadioCardsItem } from "@pig/ui/radio-cards"
import type { ColorScheme } from "@pig/ui/theme"
import { MonitorIcon, MoonIcon, SunIcon } from "@components/icons/index.js"
import { useI18n } from "@i18n/index.js"
import { useColorScheme } from "@features/theme/index.js"

const { t } = useI18n()
const { scheme, switchScheme } = useColorScheme()
const choices = computed(() => [
  { id: "auto", label: t("settings.schemeAuto"), icon: MonitorIcon },
  { id: "light", label: t("settings.schemeLight"), icon: SunIcon },
  { id: "dark", label: t("settings.schemeDark"), icon: MoonIcon },
])
</script>
