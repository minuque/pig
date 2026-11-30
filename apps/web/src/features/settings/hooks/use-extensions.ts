import { ref, watch, type Ref } from "vue"
import type { ExtensionScopeView, ExtensionView } from "@pig/protocol"
import { getExtensionScope, setExtensionEnabled } from "@client/agent-config.js"
import { errorMessage } from "@client/http.js"
import { t } from "@i18n/index.js"
import { toastStatus } from "@pig/ui/toast"

export function useExtensions(scope: Ref<string>) {
  const view = ref<ExtensionScopeView>()
  const error = ref<string>()

  async function refresh() {
    error.value = undefined

    try {
      const current = scope.value
      const next = await getExtensionScope(current)

      if (current === scope.value) view.value = next
    } catch (cause) {
      error.value = errorMessage(cause)
    }
  }

  async function setEnabled(item: ExtensionView, enabled: boolean) {
    try {
      await setExtensionEnabled(
        item.scope === "project" ? scope.value : "global",
        item.path,
        enabled,
      )
      toastStatus(t("settings.extensions.saved"), { tone: "success" })
    } catch (cause) {
      toastStatus(errorMessage(cause), { tone: "error" })
    }

    await refresh()
  }

  watch(scope, () => void refresh(), { immediate: true })

  return { view, error, refresh, setEnabled }
}
