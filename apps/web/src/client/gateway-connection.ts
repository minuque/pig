import { computed, onBeforeUnmount, ref, shallowRef, watch } from "vue"
import { useEventListener } from "@vueuse/core"

import type { ServerSnapshot } from "@/types/common-type.js"
import { t } from "@i18n/index.js"

import {
  GatewayClient,
  mergeWorkspaceGit,
  type ConnectionState,
  type Unsubscribe,
} from "@client/gateway-client.js"
import { applyRemotePreferences, hydratePreferences } from "@client/preferences.js"
import { applyRemoteSessionArchives, hydrateSessionArchives } from "@client/session-archives.js"
import { webSocketUrl } from "@client/transport.js"
import { listProviderModels } from "@client/platform.js"

export interface GatewayConnectionOptions {
  url?: string
}

const RECONNECT_ATTEMPTS = 5
const RECONNECT_BASE_MS = 400
const RECONNECT_MAX_MS = 30_000

export function useGatewayClient() {
  const client = shallowRef<GatewayClient>()
  const serverSnapshot = shallowRef<ServerSnapshot>()
  const snapshotReady = shallowRef(false)
  const connectionState = ref<ConnectionState>("disconnected")
  const connectionError = shallowRef<Error>()
  let unsubscribes: Unsubscribe[] = []
  let disposed = false
  let attachedReconnect: (() => Promise<void>) | undefined
  let wasConnected = false
  const reconnecting = shallowRef(false)
  const reconnectFailed = shallowRef(false)
  let wake: (() => void) | undefined

  function bindAttachedReconnect(fn?: () => Promise<void>) {
    attachedReconnect = fn
  }

  const connected = computed(() => connectionState.value === "connected")
  const sessions = computed(() => serverSnapshot.value?.sessions ?? [])
  const models = computed(() => serverSnapshot.value?.models ?? [])
  const defaultModel = computed(() => serverSnapshot.value?.defaultModel ?? null)
  const workspaceGit = computed(() => serverSnapshot.value?.workspaceGit ?? {})

  function refreshWorkspaceGit() {
    void client.value?.refreshWorkspaceGit()
  }

  function unsubscribeAll() {
    for (const unsubscribe of unsubscribes) unsubscribe()
    unsubscribes = []
  }

  async function connect(options: GatewayConnectionOptions = {}): Promise<GatewayClient> {
    if (disposed) throw new Error(t("errors.gatewayClientDisposed"))
    const previous = client.value
    unsubscribeAll()
    await previous?.dispose()
    connectionError.value = undefined

    const next = new GatewayClient(options.url ?? webSocketUrl(), (error) => {
      connectionError.value = error
    })

    client.value = next
    let handshake = true
    unsubscribes.push(
      next.onConnectionStateChange((change) => {
        if (handshake && change.state === "connected") return
        connectionState.value = change.state

        if (change.state === "connected") connectionError.value = undefined
        else if (change.error) connectionError.value = change.error
      }),
      next.subscribe((snapshot) => {
        serverSnapshot.value = snapshot
        snapshotReady.value = true
      }),
      next.onPreferencesChanged(applyRemotePreferences),
      next.onSessionArchivesChanged(applyRemoteSessionArchives),
      next.onWorkspaceGitChanged((changes) => {
        const snapshot = serverSnapshot.value

        if (snapshot)
          serverSnapshot.value = {
            ...snapshot,
            workspaceGit: mergeWorkspaceGit(snapshot.workspaceGit, changes),
          }
      }),
    )

    try {
      serverSnapshot.value = await next.connect()
      snapshotReady.value = true
      handshake = false
      connectionState.value = "connected"
      connectionError.value = undefined
    } catch (error) {
      snapshotReady.value = true
      handshake = false
      connectionError.value = error instanceof Error ? error : new Error(String(error))
      throw error
    }

    return next
  }

  async function refreshSessions() {
    const current = client.value

    if (!current || !serverSnapshot.value) return
    const sessions = await current.listSessions()
    const snapshot = serverSnapshot.value

    if (client.value !== current || !snapshot) return
    serverSnapshot.value = { ...snapshot, sessions: [...sessions] }
  }

  async function refreshModels() {
    if (!serverSnapshot.value) return
    const { models, defaultModel } = await listProviderModels()
    const snapshot = serverSnapshot.value

    if (!snapshot) return
    serverSnapshot.value = { ...snapshot, models, defaultModel }
  }

  async function dispose() {
    if (disposed) return
    disposed = true
    wake?.()
    const current = client.value
    unsubscribeAll()
    client.value = undefined
    connectionState.value = "disconnected"
    reconnecting.value = false
    reconnectFailed.value = false
    serverSnapshot.value = undefined
    snapshotReady.value = false
    await current?.dispose()
  }

  function isConnected() {
    return connectionState.value === "connected"
  }

  function pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms)

      function done() {
        clearTimeout(timer)
        wake = undefined
        resolve()
      }

      wake = done
    })
  }

  async function reconnectNow() {
    if (disposed) return

    if (reconnecting.value) {
      wake?.()
      return
    }

    reconnecting.value = true
    reconnectFailed.value = false

    try {
      for (let attempt = 1; !disposed && !isConnected(); attempt++) {
        if (attempt > 1)
          await pause(Math.min(RECONNECT_BASE_MS * 2 ** (attempt - 2), RECONNECT_MAX_MS))

        if (disposed || isConnected()) break

        try {
          if (attachedReconnect) await attachedReconnect()
          else await client.value?.reconnect()
        } catch {}

        if (attempt >= RECONNECT_ATTEMPTS && !isConnected()) reconnectFailed.value = true
      }
    } finally {
      reconnecting.value = false
      wake = undefined
    }
  }

  function reconnectIfDropped() {
    if (wasConnected && !disposed && connectionState.value !== "connected") void reconnectNow()
  }

  useEventListener(window, "online", reconnectIfDropped)
  useEventListener(document, "visibilitychange", () => {
    if (document.visibilityState === "visible") reconnectIfDropped()
  })

  watch(connectionState, (state) => {
    if (state === "connected") {
      reconnecting.value = false
      reconnectFailed.value = false

      if (wasConnected) {
        void hydratePreferences()
        void hydrateSessionArchives()
      }

      wasConnected = true
      return
    }

    if (state !== "disconnected" || !wasConnected || reconnecting.value || disposed) return
    void reconnectNow()
  })

  onBeforeUnmount(() => {
    void dispose()
  })
  return {
    client,
    connectionState,
    connectionError,
    connected,
    reconnecting,
    reconnectFailed,
    reconnectNow,
    sessions,
    snapshotReady,
    models,
    defaultModel,
    workspaceGit,
    refreshWorkspaceGit,
    connect,
    refreshSessions,
    refreshModels,
    bindAttachedReconnect,
    dispose,
  }
}
