import { ref, watch, type Ref } from "vue"
import type { McpExposure, McpProbe, McpScopeView, McpServerView } from "@pig/protocol"

import {
  deleteMcpServer,
  getMcpProbes,
  getMcpScope,
  logoutMcp,
  patchMcpServer,
  probeMcp,
  saveMcpServer,
} from "@client/agent-config.js"
import { errorMessage } from "@client/http.js"
import { listProviders } from "@client/platform.js"
import { t } from "@i18n/index.js"
import { toastStatus } from "@pig/ui/toast"

export type McpStatus = "idle" | "probing" | "connected" | "needsAuth" | "failed" | "disabled"

export function useMcp(scope: Ref<string>) {
  const view = ref<McpScopeView>()
  const probes = ref<Record<string, McpProbe>>({})
  const note = ref<string>()
  const probing = ref(false)
  const error = ref<string>()
  const connectedProviders = ref<Array<{ id: string; name: string }>>([])

  let probeSeq = 0

  async function refresh(options?: { preserveError?: boolean }) {
    if (!options?.preserveError) error.value = undefined

    try {
      const current = scope.value
      const [next, cached] = await Promise.all([getMcpScope(current), getMcpProbes(current)])

      if (current !== scope.value) return
      view.value = next
      probes.value = cached.probes
      note.value = cached.note
    } catch (cause) {
      error.value = errorMessage(cause)
    }
  }

  async function probe(options?: { preserveError?: boolean }) {
    const seq = ++probeSeq
    const current = scope.value

    if (!options?.preserveError) error.value = undefined
    probing.value = true

    try {
      const report = await probeMcp(current)

      if (seq !== probeSeq || current !== scope.value) return
      probes.value = report.probes
      note.value = report.note
    } catch (cause) {
      if (seq !== probeSeq || current !== scope.value) return
      error.value = errorMessage(cause)
    } finally {
      if (seq === probeSeq && current === scope.value) probing.value = false
    }
  }

  function statusOf(server: McpServerView): McpStatus {
    if (!server.enabled) return "disabled"

    if (probing.value) return "probing"
    const status = probes.value[server.name]?.status

    if (status === "connected" || status === "failed") return status

    if (status === "needs-auth") return "needsAuth"
    return "idle"
  }

  async function mutate(task: () => Promise<unknown>, successMessage?: string): Promise<boolean> {
    error.value = undefined
    let failed = false

    try {
      await task()
      toastStatus(successMessage ?? t("settings.mcp.saved"), { tone: "success" })
      return true
    } catch (cause) {
      failed = true
      error.value = errorMessage(cause)
      return false
    } finally {
      await refresh({ preserveError: failed })
    }
  }

  function setEnabled(server: McpServerView, enabled: boolean) {
    return mutate(() => patchMcpServer({ scope: scope.value, name: server.name, enabled }))
  }

  function setExposure(server: McpServerView, exposure: McpExposure) {
    return mutate(() => patchMcpServer({ scope: scope.value, name: server.name, exposure }))
  }

  function setToolExposure(server: McpServerView, toolName: string, exposure: McpExposure | null) {
    return mutate(
      () =>
        patchMcpServer({
          scope: scope.value,
          name: server.name,
          toolExposure: { [toolName]: exposure },
        }),
      t("settings.mcp.toolRuleSaved"),
    )
  }

  function createProjectOverride(server: McpServerView) {
    return mutate(
      () => patchMcpServer({ scope: scope.value, name: server.name, createOverride: true }),
      t("settings.mcp.overrideCreated"),
    )
  }

  async function loadProviders() {
    try {
      const { providers } = await listProviders()

      connectedProviders.value = providers
        .filter((provider) => provider.status.configured)
        .map(({ id, name }) => ({ id, name }))
    } catch {
      connectedProviders.value = []
    }
  }

  async function save(
    name: string,
    config: Record<string, unknown>,
    options: { previousName?: string | undefined; overwrite?: boolean } = {},
  ) {
    const result = await saveMcpServer({
      scope: scope.value,
      name,
      config,
      ...(options.previousName ? { previousName: options.previousName } : {}),
      ...(options.overwrite ? { overwrite: true } : {}),
    })

    if (!result.ok) return result.error
    await refresh()
    return undefined
  }

  function remove(server: McpServerView) {
    return mutate(
      () => deleteMcpServer(scope.value, server.name),
      server.override ? t("settings.mcp.restored") : t("settings.mcp.deleted"),
    )
  }

  async function logout(server: McpServerView) {
    error.value = undefined
    let failed = false

    try {
      await logoutMcp(scope.value, server.name)
    } catch (cause) {
      failed = true
      error.value = errorMessage(cause)
    }

    await probe({ preserveError: failed })
  }

  watch(
    scope,
    () => {
      probeSeq += 1
      probing.value = false
      void refresh()
    },
    { immediate: true },
  )
  return {
    view,
    probes,
    note,
    probing,
    error,
    connectedProviders,
    loadProviders,
    refresh,
    probe,
    statusOf,
    setEnabled,
    setExposure,
    setToolExposure,
    createProjectOverride,
    save,
    remove,
    logout,
  }
}

export type McpState = ReturnType<typeof useMcp>
