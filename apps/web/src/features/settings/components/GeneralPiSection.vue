<template>
  <section class="group">
    <div class="group-heading">
      <h2 class="group-title">{{ t("settings.pi.sessionSection") }}</h2>
      <SettingTip :text="t('settings.pi.configFileHint', { path: settings.file })" />
    </div>

    <CardList>
      <CardRow id="setting-compaction-enabled" class="row">
        <div class="copy">
          <div class="title">
            <h3 class="label">{{ t("settings.pi.compactionEnabled") }}</h3>
            <SettingReset
              v-if="settings.compaction.enabled !== DEFAULTS.compaction.enabled"
              @reset="update({ compaction: { enabled: null } })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.compactionEnabledHint") }}</p>
        </div>

        <Switch
          :model-value="settings.compaction.enabled"
          :disabled="saving"
          :aria-label="t('settings.pi.compactionEnabled')"
          @update:model-value="update({ compaction: { enabled: $event } })"
        />
      </CardRow>

      <CardRow id="setting-steering-mode" class="row">
        <div class="copy">
          <div class="title">
            <h3 class="label">{{ t("settings.pi.steeringMode") }}</h3>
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
            <h3 class="label">{{ t("settings.pi.cacheWarming") }}</h3>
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
            <h3 class="label">{{ t("settings.pi.imageAutoResize") }}</h3>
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
            <h3 class="label">{{ t("settings.pi.blockImages") }}</h3>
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

  <section class="group">
    <h2 class="group-title">{{ t("settings.pi.networkSection") }}</h2>

    <CardList>
      <CardRow id="setting-transport" class="row">
        <div class="copy">
          <div class="title">
            <h3 class="label">{{ t("settings.pi.transport") }}</h3>
            <SettingReset
              v-if="settings.transport !== DEFAULTS.transport"
              @reset="update({ transport: null })"
            />
          </div>

          <p class="desc">{{ t("settings.pi.transportHint") }}</p>
        </div>

        <Select
          :model-value="settings.transport"
          :disabled="saving"
          @update:model-value="onTransport"
        >
          <SelectTrigger class="setting-control" :aria-label="t('settings.pi.transport')">
            <OverflowTooltip class="select-overflow" :text="transportLabel ?? ''" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem v-for="option in transportOptions" :key="option.id" :value="option.id">
              {{ option.label }}
            </SelectItem>
          </SelectContent>
        </Select>
      </CardRow>

      <CardRow id="setting-http-proxy" class="row">
        <div class="copy">
          <div class="title">
            <h3 class="label">{{ t("settings.pi.httpProxy") }}</h3>
            <SettingReset v-if="settings.httpProxy !== ''" @reset="resetProxy" />
          </div>

          <p class="desc">{{ t("settings.pi.httpProxyHint") }}</p>
        </div>

        <div class="field-control">
          <SettingTextField
            :model-value="proxyDraft"
            class="setting-control"
            mono
            placeholder="http://127.0.0.1:7890"
            :disabled="saving"
            :invalid="Boolean(proxyError)"
            :aria-label="t('settings.pi.httpProxy')"
            @update:model-value="onProxyInput"
            @blur="commitProxy"
            @keydown.enter="commitProxy"
          />
          <p v-if="proxyError" class="field-error">{{ proxyError }}</p>
        </div>
      </CardRow>
    </CardList>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import SettingTextField from "@features/settings/components/SettingTextField.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import {
  PI_SETTINGS_DEFAULTS as DEFAULTS,
  validateHttpProxy,
} from "@features/settings/lib/pi-settings-view.js"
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
  PiTransport,
} from "@/types/common-type.js"

const props = defineProps<{
  settings: PiSettingsView
  saving: boolean
  update: (patch: PiSettingsPatch) => Promise<boolean>
}>()

const { t } = useI18n()
const proxyDraft = ref("")
const proxyError = ref<string>()

watch(
  () => props.settings.httpProxy,
  (next) => {
    proxyDraft.value = next
    proxyError.value = undefined
  },
  { immediate: true },
)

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

const transportOptions = computed<{ id: PiTransport; label: string }[]>(() => [
  { id: "auto", label: t("settings.pi.transportAuto") },
  { id: "sse", label: t("settings.pi.transportSse") },
  { id: "websocket", label: t("settings.pi.transportWebsocket") },
  { id: "websocket-cached", label: t("settings.pi.transportWebsocketCached") },
])
const transportLabel = computed(
  () => transportOptions.value.find((option) => option.id === props.settings.transport)?.label,
)

function onSteeringMode(value: string) {
  if (value === props.settings.steeringMode) return
  void props.update({ steeringMode: value as PiSteeringMode })
}

function onCacheWarming(value: string) {
  if (value === props.settings.cacheWarming) return
  void props.update({ cacheWarming: value as PiCacheWarmingMode })
}

function onTransport(value: string) {
  if (value === props.settings.transport) return
  void props.update({ transport: value as PiTransport })
}

function onProxyInput(value: string) {
  proxyDraft.value = value
  proxyError.value = undefined
}

async function commitProxy() {
  const trimmed = proxyDraft.value.trim()

  if (!validateHttpProxy(trimmed)) {
    proxyError.value = t("settings.pi.httpProxyInvalid")
    return
  }

  if (trimmed === props.settings.httpProxy) {
    proxyDraft.value = trimmed
    return
  }

  await props.update({ httpProxy: trimmed || null })
}

async function resetProxy() {
  proxyError.value = undefined

  if (props.settings.httpProxy === "") {
    proxyDraft.value = ""
    return
  }

  await props.update({ httpProxy: null })
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.group-heading {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  padding-inline: var(--space-md);
}

.group-heading .group-title {
  padding-inline: 0;
}

.field-control {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-2xs);
}

.field-error {
  margin: 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

@media (max-width: 720px) {
  .field-control {
    align-items: flex-start;
    inline-size: 100%;
  }
}
</style>
