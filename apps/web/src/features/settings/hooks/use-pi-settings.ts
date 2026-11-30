import { onMounted, ref } from "vue"

import { getPiSettings, patchPiSettings } from "@client/agent-config.js"
import { syncPiSettingsDisplay } from "@client/pi-settings.js"
import { errorMessage } from "@client/http.js"
import { t } from "@i18n/index.js"
import { toastStatus } from "@pig/ui/toast"
import type { PiSettingsPatch, PiSettingsView } from "@/types/common-type.js"

export function usePiSettings() {
  const settings = ref<PiSettingsView>()
  const loading = ref(false)
  const saving = ref(false)
  const error = ref<string>()

  async function refresh() {
    loading.value = true
    error.value = undefined

    try {
      const next = await getPiSettings()
      settings.value = next
      syncPiSettingsDisplay(next)
    } catch (cause) {
      error.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  }

  async function update(patch: PiSettingsPatch): Promise<boolean> {
    saving.value = true

    try {
      const next = await patchPiSettings(patch)
      settings.value = next
      syncPiSettingsDisplay(next)
      toastStatus(t("settings.pi.saved"), { tone: "success" })
      return true
    } catch (cause) {
      toastStatus(errorMessage(cause), { tone: "error" })
      return false
    } finally {
      saving.value = false
    }
  }

  onMounted(() => void refresh())

  return { settings, loading, saving, error, refresh, update }
}
