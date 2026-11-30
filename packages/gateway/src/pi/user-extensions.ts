import { createRequire } from "node:module"
import { basename, dirname, extname, join } from "node:path"
import {
  DefaultPackageManager,
  SettingsManager,
  type ResolvedResource,
} from "@earendil-works/pi-coding-agent"
import type { AgentConfigScope, ExtensionScopeView, ExtensionView } from "@pig/protocol"
import { extensionKey } from "../system/extension-allowlist.js"

const BUILTIN_PACKAGE = dirname(
  createRequire(import.meta.url).resolve("@pig/extensions/package.json"),
)

export const BUILTIN_EXTENSIONS = [
  "turn-timing",
  "file-mentions",
  "context-references",
  "subagent",
  "tasks",
  "ask",
].map((name) => join(BUILTIN_PACKAGE, "src", name, "index.ts"))

export interface ExtensionSource {
  view: ExtensionView
  root: string
  single: boolean
}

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

function isEntryFile(path: string): boolean {
  return basename(path).startsWith("index.")
}

function userSource(resource: ResolvedResource, allowed: ReadonlySet<string>): ExtensionSource {
  const { metadata } = resource
  const packaged = metadata.origin === "package"
  const single = !packaged && !isEntryFile(resource.path)

  return {
    view: {
      path: resource.path,
      name: extensionName(resource.path),
      source: packaged ? metadata.source : dirname(resource.path),
      scope: metadata.scope === "project" ? "project" : "user",
      piEnabled: resource.enabled,
      enabled: resource.enabled && allowed.has(extensionKey(resource.path)),
    },
    root: packaged ? (metadata.packageRoot ?? dirname(resource.path)) : dirname(resource.path),
    single,
  }
}

function builtinSource(path: string): ExtensionSource {
  return {
    view: {
      path,
      name: extensionName(path),
      source: "pig",
      scope: "builtin",
      piEnabled: true,
      enabled: true,
    },
    root: dirname(path),
    single: false,
  }
}

export async function extensionSources(
  agentDir: string,
  scope: AgentConfigScope,
  allowed: ReadonlySet<string>,
): Promise<ExtensionSource[]> {
  const cwd = scope === "global" ? agentDir : scope
  const users = (await resolveUserExtensions(cwd, agentDir))
    .map((item) => userSource(item, allowed))
    .filter((item) => scope !== "global" || item.view.scope === "user")
  return [...BUILTIN_EXTENSIONS.map(builtinSource), ...users]
}

export async function listExtensions(
  agentDir: string,
  scope: AgentConfigScope,
  allowed: ReadonlySet<string>,
): Promise<ExtensionScopeView> {
  const views = (await extensionSources(agentDir, scope, allowed)).map((item) => item.view)
  const own = scope === "global" ? "user" : "project"

  return {
    builtin: views.filter((view) => view.scope === "builtin"),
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
