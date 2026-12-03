<template>
  <CardRow class="mcp-row" :data-expanded="expanded ? '' : undefined">
    <div class="row-head">
      <button type="button" class="row-open" :aria-expanded="expanded" @click="emit('toggle')">
        <span class="row-main">
          <span class="row-name">
            {{ server.name }}

            <Badge v-if="server.override" size="s" variant="soft" color="info">
              {{ t("settings.mcp.override") }}
            </Badge>

            <StatusIndicator
              :status="TONES[state.statusOf(server)]"
              size="s"
              :label="t(`settings.mcp.status.${state.statusOf(server)}`)"
            />
          </span>

          <span class="row-sub">{{ target }}</span>
        </span>
      </button>

      <Select
        size="s"
        :model-value="server.exposure"
        @update:model-value="state.setExposure(server, $event as McpExposure)"
      >
        <SelectTrigger
          variant="ghost"
          :aria-label="`${server.name} ${t('settings.mcp.exposure')}`"
          @click.stop
        >
          {{ server.exposure }}
        </SelectTrigger>

        <SelectContent>
          <SelectItem v-for="option in EXPOSURES" :key="option" :value="option">
            {{ option }} · {{ t(`settings.mcp.exposureHint.${option}`) }}
          </SelectItem>
        </SelectContent>
      </Select>

      <Switch
        :model-value="server.enabled"
        size="s"
        :aria-label="server.name"
        @click.stop
        @update:model-value="state.setEnabled(server, $event)"
      />

      <ChevronRightIcon class="row-chevron" :data-open="expanded ? '' : undefined" />
    </div>

    <div v-if="expanded" class="row-panel">
      <div class="panel-bar">
        <TabsRoot v-model="tab">
          <TabsList variant="segmented" size="s">
            <TabsTrigger value="tools">{{ t("settings.mcp.tabTools") }}</TabsTrigger>
            <TabsTrigger v-if="!server.override" value="config">
              {{ t("settings.mcp.tabConfig") }}
            </TabsTrigger>
          </TabsList>
        </TabsRoot>

        <SettingTip v-if="server.override" :text="t('settings.mcp.createOverrideTip')" />

        <div class="panel-actions">
          <Button
            type="button"
            size="s"
            variant="outline"
            :disabled="!server.enabled"
            :loading="state.probing.value"
            @click="state.probe()"
          >
            {{
              probe?.status === "connected" ? t("settings.mcp.refresh") : t("settings.mcp.probe")
            }}
          </Button>

          <Button
            v-if="oauth === 'logout'"
            type="button"
            size="s"
            variant="outline"
            @click="state.logout(server)"
          >
            {{ t("settings.mcp.logout") }}
          </Button>

          <Button
            v-else-if="oauth === 'login'"
            type="button"
            size="s"
            variant="outline"
            @click="loggingIn = true"
          >
            {{ t("settings.mcp.login") }}
          </Button>

          <Button
            v-if="server.override"
            type="button"
            size="s"
            variant="outline"
            @click="emit('jumpGlobal')"
          >
            {{ t("settings.mcp.jumpGlobal") }}
          </Button>

          <Button
            type="button"
            size="s"
            variant="outline"
            color="danger"
            @click="confirming = true"
          >
            {{ server.override ? t("settings.mcp.restore") : t("settings.mcp.delete") }}
          </Button>
        </div>
      </div>

      <McpLogin
        v-if="loggingIn"
        :scope="scope"
        :name="server.name"
        @done="onSignedIn"
        @close="loggingIn = false"
      />

      <Banner
        v-if="probe?.status === 'failed' || probe?.status === 'needs-auth'"
        color="warning"
        variant="surface"
        size="s"
        class="probe-error"
      >
        <template #icon><TriangleAlertIcon class="size-icon" /></template>
        {{ probe.error || t(`settings.mcp.status.${state.statusOf(server)}`) }}
      </Banner>

      <McpToolsTab v-if="tab === 'tools' || server.override" :state="state" :server="server" />

      <McpServerForm
        v-else
        :key="server.name"
        :state="state"
        :scope="scope"
        :server="server"
        inline
        @saved="onSaved"
        @cancel="tab = 'tools'"
      />
    </div>

    <AlertDialog v-model:open="confirming">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              server.override
                ? t("settings.mcp.restoreTitle", { name: server.name })
                : t("settings.mcp.deleteTitle", { name: server.name })
            }}
          </AlertDialogTitle>

          <AlertDialogDescription>
            {{
              server.override
                ? t("settings.mcp.restoreBody")
                : t("settings.mcp.deleteBody", { file: state.view.value?.file ?? "" })
            }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="state.remove(server)">
            {{ server.override ? t("settings.mcp.restore") : t("settings.mcp.delete") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </CardRow>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import type { McpExposure, McpServerView } from "@pig/protocol"

import { ChevronRightIcon, TriangleAlertIcon } from "@components/icons/index.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import McpLogin from "@features/settings/components/mcp/McpLogin.vue"
import McpServerForm from "@features/settings/components/mcp/McpServerForm.vue"
import McpToolsTab from "@features/settings/components/mcp/McpToolsTab.vue"
import type { McpState } from "@features/settings/hooks/use-mcp.js"
import { EXPOSURES, joinArgs, oauthAction } from "@features/settings/lib/mcp-draft.js"
import { useI18n } from "@i18n/index.js"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@pig/ui/alert-dialog"
import { Banner } from "@pig/ui/banner"
import { Badge } from "@pig/ui/badge"
import { Button } from "@pig/ui/button"
import { CardRow } from "@pig/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { StatusIndicator, type StatusTone } from "@pig/ui/status-indicator"
import { Switch } from "@pig/ui/switch"
import { TabsList, TabsRoot, TabsTrigger } from "@pig/ui/tabs"

const TONES = {
  idle: "idle",
  probing: "running",
  connected: "success",
  needsAuth: "warning",
  failed: "error",
  disabled: "idle",
} as const satisfies Record<string, StatusTone>
const props = defineProps<{
  state: McpState
  server: McpServerView
  scope: string
  expanded: boolean
}>()
const emit = defineEmits<{ toggle: []; renamed: [name: string]; jumpGlobal: [] }>()
const { t } = useI18n()
const tab = ref<"tools" | "config">("tools")
const confirming = ref(false)
const loggingIn = ref(false)
const probe = computed(() => props.state.probes.value[props.server.name])
const oauth = computed(() => oauthAction(props.server, probe.value))
const target = computed(() => {
  const { config } = props.server
  return typeof config.command === "string"
    ? `${config.command} ${joinArgs(config.args)}`.trim()
    : String(config.url ?? "")
})

function onSaved(name: string) {
  tab.value = "tools"
  emit("renamed", name)
}

async function onSignedIn() {
  loggingIn.value = false
  await props.state.probe()
}
</script>

<style scoped>
.mcp-row {
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.row-head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.row-open {
  display: flex;
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.row-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  padding-block: var(--space-xs);
}

.row-name {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
}

.row-sub {
  overflow: hidden;
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-chevron {
  flex: none;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.row-chevron[data-open] {
  transform: rotate(90deg);
}

.row-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding-block: var(--space-sm) var(--space-md);
  box-shadow: var(--separator-top);
}

.panel-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  min-block-size: var(--control-sm);
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
  margin-inline-start: auto;
}

.probe-error :deep([data-slot="banner-body"]) {
  font-family: var(--font-mono);
  white-space: pre-wrap;
}
</style>
