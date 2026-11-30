import { ref } from "vue"
import type {
  AgentConfigScope,
  ExtensionDetailView,
  ExtensionScopeView,
  FileTextResponse,
  LoginEvent,
  McpExposure,
  McpProbeReport,
  McpScopeView,
  PiSettingsPatch,
  PiSettingsView,
  PromptFileView,
  PromptScopeView,
  SkillFileView,
  SkillScopeView,
} from "@pig/protocol"

import { openLoginEvents, request } from "@client/platform.js"

export const workspaceCommandsRevision = ref(0)

function bumpWorkspaceCommands() {
  workspaceCommandsRevision.value += 1
}

export function getMcpScope(scope: AgentConfigScope): Promise<McpScopeView> {
  return request("GET /api/v1/platform/mcp", { query: { scope } })
}

export function saveMcpServer(input: {
  scope: AgentConfigScope
  name: string
  previousName?: string
  overwrite?: boolean
  config: Record<string, unknown>
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return request("PUT /api/v1/platform/mcp/server", { body: input })
}

export async function patchMcpServer(input: {
  scope: AgentConfigScope
  name: string
  enabled?: boolean
  exposure?: McpExposure
  toolExposure?: Record<string, McpExposure | null>
  createOverride?: boolean
}): Promise<void> {
  await request("PATCH /api/v1/platform/mcp/server", { body: input })
}

export async function deleteMcpServer(scope: AgentConfigScope, name: string): Promise<void> {
  await request("DELETE /api/v1/platform/mcp/server", { body: { scope, name } })
}

export function getMcpProbes(scope: AgentConfigScope): Promise<McpProbeReport> {
  return request("GET /api/v1/platform/mcp/probes", { query: { scope } })
}

export function probeMcp(scope: AgentConfigScope): Promise<McpProbeReport> {
  return request("POST /api/v1/platform/mcp/probe", { body: { scope } })
}

export function loginMcp(scope: AgentConfigScope, name: string): Promise<{ loginId: string }> {
  return request("POST /api/v1/platform/mcp/login", { body: { scope, name } })
}

export function openMcpLoginEvents(
  loginId: string,
  onEvent: (event: LoginEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  return openLoginEvents(
    loginId,
    0,
    onEvent,
    signal,
    "GET /api/v1/platform/mcp/login/:loginId/events",
  )
}

export async function cancelMcpLogin(loginId: string): Promise<void> {
  await request("POST /api/v1/platform/mcp/login/:loginId/cancel", { params: { loginId } })
}

export async function logoutMcp(scope: AgentConfigScope, name: string): Promise<void> {
  await request("POST /api/v1/platform/mcp/logout", { body: { scope, name } })
}

export function getExtensionScope(scope: AgentConfigScope): Promise<ExtensionScopeView> {
  return request("GET /api/v1/platform/extensions", { query: { scope } })
}

export function getExtensionDetail(
  scope: AgentConfigScope,
  path: string,
  locale: string,
): Promise<ExtensionDetailView> {
  return request("GET /api/v1/platform/extensions/detail", { query: { scope, path, locale } })
}

export function readExtensionFile(
  scope: AgentConfigScope,
  path: string,
  file: string,
): Promise<FileTextResponse> {
  return request("GET /api/v1/platform/extensions/file", { query: { scope, path, file } })
}

export async function setExtensionEnabled(
  scope: AgentConfigScope,
  path: string,
  enabled: boolean,
): Promise<void> {
  await request("PATCH /api/v1/platform/extensions/enabled", { body: { scope, path, enabled } })
  bumpWorkspaceCommands()
}

export function getSkillScope(scope: AgentConfigScope): Promise<SkillScopeView> {
  return request("GET /api/v1/platform/skill-settings", { query: { scope } })
}

export function readSkill(scope: AgentConfigScope, path: string): Promise<SkillFileView> {
  return request("GET /api/v1/platform/skill-settings/file", { query: { scope, path } })
}

export function readSkillAsset(
  scope: AgentConfigScope,
  path: string,
  file: string,
): Promise<FileTextResponse> {
  return request("GET /api/v1/platform/skill-settings/asset", { query: { scope, path, file } })
}

export async function writeSkill(
  scope: AgentConfigScope,
  path: string,
  raw: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await request("PUT /api/v1/platform/skill-settings/file", {
    body: { scope, path, raw },
  })
  if (result.ok) bumpWorkspaceCommands()
  return result
}

export async function createSkill(
  scope: AgentConfigScope,
  name: string,
  description: string,
): Promise<{ filePath: string } | { error: string }> {
  const result = await request("POST /api/v1/platform/skill-settings", {
    body: { scope, name, description },
  })
  if ("filePath" in result) bumpWorkspaceCommands()
  return result
}

export async function setSkillEnabled(
  scope: AgentConfigScope,
  filePath: string,
  enabled: boolean,
): Promise<void> {
  await request("PATCH /api/v1/platform/skill-settings/enabled", {
    body: { scope, filePath, enabled },
  })
  bumpWorkspaceCommands()
}

export async function patchSkillConfig(input: {
  scope: AgentConfigScope
  enableSkillCommands?: boolean
  customDirs?: string[]
}): Promise<void> {
  await request("PATCH /api/v1/platform/skill-settings/config", { body: input })
  bumpWorkspaceCommands()
}

export async function deleteSkill(scope: AgentConfigScope, path: string): Promise<void> {
  await request("DELETE /api/v1/platform/skill-settings", { body: { scope, path } })
  bumpWorkspaceCommands()
}

export function getPromptScope(scope: AgentConfigScope): Promise<PromptScopeView> {
  return request("GET /api/v1/platform/prompt-settings", { query: { scope } })
}

export function readPrompt(scope: AgentConfigScope, path: string): Promise<PromptFileView> {
  return request("GET /api/v1/platform/prompt-settings/file", { query: { scope, path } })
}

export async function writePrompt(
  scope: AgentConfigScope,
  path: string,
  raw: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await request("PUT /api/v1/platform/prompt-settings/file", {
    body: { scope, path, raw },
  })
  if (result.ok) bumpWorkspaceCommands()
  return result
}

export async function createPrompt(
  scope: AgentConfigScope,
  name: string,
  description: string,
  argumentHint?: string,
): Promise<{ filePath: string } | { error: string }> {
  const result = await request("POST /api/v1/platform/prompt-settings", {
    body: {
      scope,
      name,
      description,
      ...(argumentHint ? { argumentHint } : {}),
    },
  })
  if ("filePath" in result) bumpWorkspaceCommands()
  return result
}

export async function setPromptEnabled(
  scope: AgentConfigScope,
  filePath: string,
  enabled: boolean,
): Promise<void> {
  await request("PATCH /api/v1/platform/prompt-settings/enabled", {
    body: { scope, filePath, enabled },
  })
  bumpWorkspaceCommands()
}

export async function patchPromptConfig(input: {
  scope: AgentConfigScope
  customDirs?: string[]
}): Promise<void> {
  await request("PATCH /api/v1/platform/prompt-settings/config", { body: input })
  bumpWorkspaceCommands()
}

export async function deletePrompt(scope: AgentConfigScope, path: string): Promise<void> {
  await request("DELETE /api/v1/platform/prompt-settings", { body: { scope, path } })
  bumpWorkspaceCommands()
}

export function getPiSettings(): Promise<PiSettingsView> {
  return request("GET /api/v1/platform/pi-settings")
}

export async function patchPiSettings(patch: PiSettingsPatch): Promise<PiSettingsView> {
  const view = await request("PATCH /api/v1/platform/pi-settings", { body: patch })
  bumpWorkspaceCommands()
  return view
}
