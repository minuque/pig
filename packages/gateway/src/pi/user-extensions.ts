import { basename, dirname, extname } from "node:path"
import {
  DefaultPackageManager,
  SettingsManager,
  type ResolvedResource,
} from "@earendil-works/pi-coding-agent"
import type { AgentConfigScope, ExtensionScopeView, ExtensionView } from "@pig/protocol"
import { extensionKey } from "../system/extension-allowlist.js"

async function resolveUserExtensions(cwd: string, agentDir: string): Promise<ResolvedResource[]> {
  const settingsManager = SettingsManager.create(cwd, agentDir)
  const manager = new DefaultPackageManager({
    cwd,
    agentDir,
    settingsManager,
    commandOutput: "capture",
  })
  const resolved = await manager.resolve(async () => "skip")
  return resolved.extensions.filter((item) => item.metadata.scope !== "temporary")
}

function extensionName(path: string): string {
  const file = basename(path)
  const stem = file.slice(0, file.length - extname(file).length)
  return stem === "index" ? basename(dirname(path)) : stem
}

function viewOf(resource: ResolvedResource, allowed: ReadonlySet<string>): ExtensionView {
  const { metadata } = resource
  return {
    path: resource.path,
    name: extensionName(resource.path),
    source: metadata.origin === "package" ? metadata.source : dirname(resource.path),
    scope: metadata.scope === "project" ? "project" : "user",
    piEnabled: resource.enabled,
    enabled: resource.enabled && allowed.has(extensionKey(resource.path)),
  }
}

export async function listExtensions(
  agentDir: string,
  scope: AgentConfigScope,
  allowed: ReadonlySet<string>,
): Promise<ExtensionScopeView> {
  const cwd = scope === "global" ? agentDir : scope
  const views = (await resolveUserExtensions(cwd, agentDir)).map((item) => viewOf(item, allowed))
  const own = scope === "global" ? "user" : "project"

  return {
    extensions: views.filter((view) => view.scope === own),
    inherited: scope === "global" ? [] : views.filter((view) => view.scope === "user"),
  }
}

export async function enabledExtensionPaths(
  cwd: string,
  agentDir: string,
  allowed: ReadonlySet<string>,
): Promise<string[]> {
  if (allowed.size === 0) return []
  return (await resolveUserExtensions(cwd, agentDir))
    .filter((item) => item.enabled && allowed.has(extensionKey(item.path)))
    .map((item) => item.path)
}
