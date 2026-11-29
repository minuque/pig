<template>
  <fieldset class="onboarding-themes">
    <legend class="sr-only">{{ t("onboarding.themeLabel") }}</legend>
    <label
      v-for="choice in CHOICES"
      :key="choice"
      class="onboarding-theme"
      :class="{ 'is-selected': scheme === choice }"
    >
      <input
        type="radio"
        name="onboarding-theme"
        :value="choice"
        :checked="scheme === choice"
        @click="choose(choice, $event)"
      />
      <span class="onboarding-theme-frame">
        <template v-if="choice === 'auto'">
          <OnboardingPreview v-bind="preview" scheme="light" still />
          <span class="onboarding-theme-half">
            <OnboardingPreview v-bind="preview" scheme="dark" still />
          </span>
        </template>
        <OnboardingPreview v-else v-bind="preview" :scheme="choice" still />
        <span class="onboarding-theme-check"><CheckIcon :size="11" :stroke-width="3" /></span>
      </span>
      <span class="onboarding-theme-label">{{ t(`onboarding.themes.${choice}`) }}</span>
      <span class="onboarding-theme-note">{{ t(`onboarding.themes.${choice}Note`) }}</span>
    </label>
  </fieldset>
</template>

<script setup lang="ts">
import { nextTick } from "vue"
import { CheckIcon } from "@lucide/vue"
import type { ColorScheme } from "@pig/ui/theme"
import { useI18n } from "@i18n/index.js"
import { useColorScheme } from "@features/theme/index.js"
import { revealTheme } from "@features/onboarding/lib/motion.js"
import OnboardingPreview, { type PreviewModel } from "./OnboardingPreview.vue"

defineProps<{ preview: { name: string; avatar: string; models: PreviewModel[] } }>()

const CHOICES = ["auto", "light", "dark"] as const
const { t } = useI18n()
const { scheme, isDark, setScheme } = useColorScheme()

function choose(value: ColorScheme, event: MouseEvent) {
  if (value === scheme.value) return
  const dark =
    value === "auto" ? window.matchMedia("(prefers-color-scheme: dark)").matches : value === "dark"
  const apply = async () => {
    setScheme(value)
    await nextTick()
  }

  if (dark === isDark.value) {
    void apply()
    return
  }

  const box = (event.currentTarget as HTMLElement).closest("label")!.getBoundingClientRect()
  revealTheme(
    event.detail > 0
      ? { x: event.clientX, y: event.clientY }
      : { x: box.left + box.width / 2, y: box.top + box.height / 2 },
    apply,
  )
}
</script>
