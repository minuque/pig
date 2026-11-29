import { computed, shallowRef } from "vue"
import { toastAction } from "@pig/ui/toast"
import { useI18n } from "@i18n/index.js"
import { useSettingsDialog } from "@features/settings/hooks/use-settings-dialog.js"

const RELEASES = "https://github.com/minuque/pig/releases"
const state = shallowRef<DesktopUpdateState>()
let started = false

export function useAppUpdate() {
  const { t } = useI18n()
  const { openSettings } = useSettingsDialog()
  const bridge = typeof window === "undefined" ? undefined : window.pigDesktop?.update

  if (bridge && !started) {
    started = true
    bridge.onChange((next) => (state.value = next))
    void bridge.getState().then((initial) => {
      if (!initial) return
      state.value = initial

      if (initial.updatedFrom)
        toastAction(t("update.updated", { version: initial.version }), {
          label: t("update.viewNotes"),
          icon: "open",
          run: () => openSettings("about"),
        })
    })
  }

  const supported = computed(() => state.value?.supported === true)
  const phase = computed(() => state.value?.phase ?? "idle")
  const busy = computed(() => phase.value === "checking" || phase.value === "downloading")
  const pending = computed(() => phase.value === "ready" || phase.value === "available")
  const releaseUrl = computed(() =>
    state.value?.latest ? `${RELEASES}/tag/v${state.value.latest}` : RELEASES,
  )
  const status = computed(() => {
    const current = state.value

    if (!current) return ""
    const latest = current.latest ?? ""

    switch (current.phase) {
      case "checking":
        return t("update.checking")
      case "latest":
        return t("update.latest")
      case "available":
        return current.manual
          ? t("update.availableManual", { version: latest })
          : t("update.available", { version: latest })
      case "downloading":
        return t("update.downloading", { version: latest, percent: Math.floor(current.progress) })
      case "ready":
        return t("update.ready", { version: latest })
      case "error":
        return t("update.failed")
      default:
        return ""
    }
  })

  return {
    state,
    supported,
    phase,
    busy,
    pending,
    status,
    releaseUrl,
    check: () => bridge?.check(),
    download: () => bridge?.download(),
    install: () => bridge?.install(),
    setAuto: (value: boolean) => bridge?.setAuto(value),
  }
}
