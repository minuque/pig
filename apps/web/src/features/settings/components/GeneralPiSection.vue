<template>
  <section class="group">
    <h2 class="group-title">{{ t("settings.pi.networkSection") }}</h2>

    <CardList>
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
          <p class="desc field-error" role="status" aria-live="polite">{{ proxyError ?? "" }}</p>
        </div>
      </CardRow>
    </CardList>
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from "vue"

import SettingReset from "@features/settings/components/SettingReset.vue"
import SettingTextField from "@features/settings/components/SettingTextField.vue"
import { validateHttpProxy } from "@features/settings/lib/pi-settings-view.js"
import { useI18n } from "@i18n/index.js"
import { CardList, CardRow } from "@pig/ui/card"
import type { PiSettingsPatch, PiSettingsView } from "@/types/common-type.js"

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
