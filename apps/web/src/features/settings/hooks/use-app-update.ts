import { computed, shallowRef } from "vue"
import { toastAction } from "@pig/ui/toast"
import { t as translate, useI18n } from "@i18n/index.js"
import { confirmIfRunning } from "@components/layout/hooks/use-close-guard.js"

const state = shallowRef<DesktopUpdateState>()
const changelogOpen = shallowRef(false)
let started = false
let updatedVersion: string | undefined
let startupDone = false

function announceUpdated() {
  if (!startupDone || !updatedVersion) return
  const version = updatedVersion

  updatedVersion = undefined
  toastAction(translate("update.updated", { version }), {
    label: translate("update.viewNotes"),
    icon: "open",
    run: () => (changelogOpen.value = true),
  })
}

export function markStartupDone() {
  startupDone = true
  announceUpdated()
}

export function useAppUpdate() {
  const { t } = useI18n()
  const bridge = typeof window === "undefined" ? undefined : window.pigDesktop?.update

  if (bridge && !started) {
    started = true
    bridge.onChange((next) => (state.value = next))
    void bridge.getState().then((initial) => {
      if (!initial) return
      state.value = initial

      if (initial.updatedFrom) {
        updatedVersion = initial.version
        announceUpdated()
      }
    })
  }

  const supported = computed(() => state.value?.supported === true)
  const phase = computed(() => state.value?.phase ?? "idle")
  const busy = computed(() => phase.value === "checking" || phase.value === "downloading")
  const pending = computed(() => phase.value === "ready" || phase.value === "available")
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
        return t("update.available", { version: latest })
      case "downloading":
        return t("update.downloading", { version: latest, percent: Math.floor(current.progress) })
      case "ready":
        return t("update.ready", { version: latest })
      case "error":
        return current.failure === "download" ? t("update.downloadFailed") : t("update.failed")
      default:
        return ""
    }
  })

  return {
    state,
    changelogOpen,
    supported,
    phase,
    busy,
    pending,
    status,
    check: () => bridge?.check(),
    download: () => bridge?.download(),
    install: () => confirmIfRunning({ kind: "install", run: () => void bridge?.install() }),
    setAuto: (value: boolean) => bridge?.setAuto(value),
  }
}
