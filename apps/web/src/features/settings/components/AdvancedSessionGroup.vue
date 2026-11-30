<template>
  <section class="group">
    <h3 class="sub-title">{{ t("settings.pi.sessionSection") }}</h3>

    <CardList>
      <CardRow id="setting-steering-mode" class="row">
        <div class="copy">
          <div class="title">
            <h4 class="label">{{ t("settings.pi.steeringMode") }}</h4>
            <SettingReset
              v-if="settings.steeringMode !== DEFAULTS.steeringMode"
              @reset="update({ steeringMode: null })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.steeringModeHint") }}</p>
        </div>

        <Select
          :model-value="settings.steeringMode"
          :disabled="saving"
          @update:model-value="onSteeringMode"
        >
          <SelectTrigger class="setting-control" :aria-label="t('settings.pi.steeringMode')">
            <OverflowTooltip class="select-overflow" :text="steeringLabel ?? ''" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem v-for="option in steeringOptions" :key="option.id" :value="option.id">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </CardRow>

      <CardRow id="setting-cache-warming" class="row">
        <div class="copy">
          <div class="title">
            <h4 class="label">{{ t("settings.pi.cacheWarming") }}</h4>
            <SettingReset
              v-if="settings.cacheWarming !== DEFAULTS.cacheWarming"
              @reset="update({ cacheWarming: null })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.cacheWarmingHint") }}</p>
        </div>

        <Select
          :model-value="settings.cacheWarming"
          :disabled="saving"
          @update:model-value="onCacheWarming"
        >
          <SelectTrigger class="setting-control" :aria-label="t('settings.pi.cacheWarming')">
            <OverflowTooltip class="select-overflow" :text="cacheWarmingLabel ?? ''" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem v-for="option in cacheWarmingOptions" :key="option.id" :value="option.id">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </CardRow>

      <CardRow id="setting-images-auto-resize" class="row">
        <div class="copy">
          <div class="title">
            <h4 class="label">{{ t("settings.pi.imageAutoResize") }}</h4>
            <SettingReset
              v-if="settings.images.autoResize !== DEFAULTS.images.autoResize"
              @reset="update({ images: { autoResize: null } })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.imageAutoResizeHint") }}</p>
        </div>

        <Switch
          :model-value="settings.images.autoResize"
          :disabled="saving"
          :aria-label="t('settings.pi.imageAutoResize')"
          @update:model-value="update({ images: { autoResize: $event } })"
        />
      </CardRow>

      <CardRow id="setting-images-block" class="row">
        <div class="copy">
          <div class="title">
            <h4 class="label">{{ t("settings.pi.blockImages") }}</h4>
            <SettingReset
              v-if="settings.images.blockImages !== DEFAULTS.images.blockImages"
              @reset="update({ images: { blockImages: null } })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.blockImagesHint") }}</p>
        </div>

        <Switch
          :model-value="settings.images.blockImages"
          :disabled="saving"
          :aria-label="t('settings.pi.blockImages')"
          @update:model-value="update({ images: { blockImages: $event } })"
        />
      </CardRow>
    </CardList>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import { PI_SETTINGS_DEFAULTS as DEFAULTS } from "@features/settings/lib/pi-settings-view.js"
import { useI18n } from "@i18n/index.js"
import { CardList, CardRow } from "@pig/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { Switch } from "@pig/ui/switch"
import { OverflowTooltip } from "@pig/ui/tooltip"
import type {
  PiCacheWarmingMode,
  PiSettingsPatch,
  PiSettingsView,
  PiSteeringMode,
} from "@/types/common-type.js"

const props = defineProps<{
  settings: PiSettingsView
  saving: boolean
  update: (patch: PiSettingsPatch) => Promise<boolean>
}>()

const { t } = useI18n()

const steeringOptions = computed<{ id: PiSteeringMode; label: string }[]>(() => [
  { id: "one-at-a-time", label: t("settings.pi.steeringOne") },
  { id: "all", label: t("settings.pi.steeringAll") },
])
const steeringLabel = computed(
  () => steeringOptions.value.find((option) => option.id === props.settings.steeringMode)?.label,
)

const cacheWarmingOptions = computed<{ id: PiCacheWarmingMode; label: string }[]>(() => [
  { id: "idle", label: t("settings.pi.cacheWarmingIdle") },
  { id: "streaming", label: t("settings.pi.cacheWarmingStreaming") },
  { id: "off", label: t("settings.pi.cacheWarmingOff") },
])
const cacheWarmingLabel = computed(
  () =>
    cacheWarmingOptions.value.find((option) => option.id === props.settings.cacheWarming)?.label,
)

function onSteeringMode(value: string) {
  if (value === props.settings.steeringMode) return
  void props.update({ steeringMode: value as PiSteeringMode })
}

function onCacheWarming(value: string) {
  if (value === props.settings.cacheWarming) return
  void props.update({ cacheWarming: value as PiCacheWarmingMode })
}
</script>

<style scoped src="./pane.css"></style>
