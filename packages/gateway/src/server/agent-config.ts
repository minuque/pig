import type { IncomingMessage, ServerResponse } from "node:http"
import type { AgentConfigScope, LoginEvent, McpExposure } from "@pig/protocol"
import { mcpConfigFile, readMcpScope, validateServer } from "../pi/mcp-config.js"
import { patchMcpServer, putMcpServer, removeMcpServer } from "../pi/mcp-config-write.js"
import { patchPiSettings, PiSettingsError, readPiSettings } from "../pi/pi-settings.js"
import type { PiHostService } from "../pi/service.js"
import { readExtensionDetail, readExtensionFile } from "../pi/extension-detail.js"
import { extensionSources, listExtensions } from "../pi/user-extensions.js"
import { extensionKey } from "../system/extension-allowlist.js"
import {
  createSkill,
  deleteSkill,
  isKnownSkillPath,
  listSkills,
  readSkillAsset,
  readSkillFile,
  setSkillEnabled,
  updateSkillSettings,
  writeSkillFile,
} from "../pi/skills-config.js"
import { createPromptRoutes } from "./prompt-routes.js"
import { reloadProviderHttp } from "./provider-http.js"
import {
  defaultMapError,
  HttpError,
  HttpRouter,
  type HttpDeps,
  type HttpRouteTable,
  type MapError,
} from "./router.js"

export type AgentConfigDeps = HttpDeps & { hostService: PiHostService }

const EXPOSURES: readonly string[] = ["codemode", "deferred", "direct", "hidden"]

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

async function scopeOf(raw: unknown, deps: AgentConfigDeps): Promise<AgentConfigScope> {
  const scope = text(raw)

  if (scope === "global") return scope

  if (!scope || !(await deps.hostService.isKnownWorkspace(scope)))
    throw new HttpError(403, "FORBIDDEN")
  return scope
}

function changed(deps: AgentConfigDeps, scope: AgentConfigScope): void {
  deps.hostService.invalidateResources(scope === "global" ? undefined : scope)
}

function ownServer(deps: AgentConfigDeps, scope: AgentConfigScope, name: string) {
  const server = readMcpScope(deps.hostService.agentDir, scope).servers.find((s) => s.name === name)

  if (!server) throw new HttpError(404, "NOT_FOUND")
  return server
}

async function knownExtension(deps: AgentConfigDeps, scope: AgentConfigScope, path: string) {
  const sources = await extensionSources(
    deps.hostService.agentDir,
    scope,
    deps.hostService.extensionAllowlist.read(),
  )
  const source = sources.find((item) => item.view.path === path)

  if (!source) throw new HttpError(403, "FORBIDDEN")
  return source
}

async function knownSkill(deps: AgentConfigDeps, scope: AgentConfigScope, path: string) {
  if (!path || !(await isKnownSkillPath(deps.hostService.agentDir, scope, path)))
    throw new HttpError(403, "FORBIDDEN")
  return path
}

function toolExposureOf(raw: unknown): Record<string, McpExposure | null> | undefined {
  if (raw === undefined) return undefined

  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    !Object.values(raw).every((value) => value === null || EXPOSURES.includes(value as string))
  )
    throw new HttpError(400, "INVALID_REQUEST")
  return raw as Record<string, McpExposure | null>
}

function frame(event: LoginEvent): string {
  return `id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`
}

const agentConfigRoutes = {
  "GET /api/v1/platform/mcp": async ({ url, deps }) =>
    readMcpScope(deps.hostService.agentDir, await scopeOf(url.searchParams.get("scope"), deps)),

  "PUT /api/v1/platform/mcp/server": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const name = text(payload.name)
    const result = validateServer(name, payload.config, scope === "global" ? "global" : "project")

    if ("error" in result) return { ok: false, error: result.error }
    const previous = text(payload.previousName)
    const taken = readMcpScope(ctx.deps.hostService.agentDir, scope).servers.some(
      (server) => server.name === name,
    )

    if (taken && previous !== name && payload.overwrite !== true)
      return { ok: false, error: `MCP server "${name}" already exists` }

    putMcpServer(
      mcpConfigFile(ctx.deps.hostService.agentDir, scope),
      name,
      payload.config as Record<string, unknown>,
      previous || undefined,
    )
    changed(ctx.deps, scope)
    return { ok: true }
  },

  "PATCH /api/v1/platform/mcp/server": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const name = text(payload.name)
    const toolExposure = toolExposureOf(payload.toolExposure)
    const view = readMcpScope(ctx.deps.hostService.agentDir, scope)
    const own = view.servers.some((server) => server.name === name)
    const wantsOverride =
      payload.createOverride === true ||
      toolExposure !== undefined ||
      payload.enabled !== undefined ||
      payload.exposure !== undefined
    const createOverride =
      !own &&
      wantsOverride &&
      scope !== "global" &&
      view.inherited.some((server) => server.name === name)

    if (!own && !createOverride) throw new HttpError(404, "NOT_FOUND")
    patchMcpServer(
      mcpConfigFile(ctx.deps.hostService.agentDir, scope),
      name,
      {
        ...(typeof payload.enabled === "boolean" ? { enabled: payload.enabled } : {}),
        ...(EXPOSURES.includes(text(payload.exposure))
          ? { exposure: text(payload.exposure) as McpExposure }
          : {}),
        ...(toolExposure ? { toolExposure } : {}),
      },
      { allowCreateOverride: createOverride },
    )
    changed(ctx.deps, scope)
    return { ok: true }
  },

  "DELETE /api/v1/platform/mcp/server": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const name = text(payload.name)

    ownServer(ctx.deps, scope, name)
    removeMcpServer(mcpConfigFile(ctx.deps.hostService.agentDir, scope), name)
    changed(ctx.deps, scope)
    return { ok: true }
  },

  "GET /api/v1/platform/mcp/probes": async ({ url, deps }) =>
    deps.hostService.mcpCli.cached(await scopeOf(url.searchParams.get("scope"), deps)),

  "POST /api/v1/platform/mcp/probe": async (ctx) => {
    const payload = await ctx.json()
    return ctx.deps.hostService.mcpCli.probe(await scopeOf(payload.scope, ctx.deps))
  },

  "POST /api/v1/platform/mcp/login": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const name = text(payload.name)
    const view = readMcpScope(ctx.deps.hostService.agentDir, scope)
    const own = view.servers.find((s) => s.name === name)

    if (!own && !view.inherited.some((s) => s.name === name)) throw new HttpError(404, "NOT_FOUND")
    const local = scope !== "global" && own !== undefined && !own.override
    return { loginId: ctx.deps.hostService.mcpCli.login(scope, name, local) }
  },

  "GET /api/v1/platform/mcp/login/:loginId/events": async ({ res, url, params, deps }) => {
    const cli = deps.hostService.mcpCli

    if (!cli.hasLogin(params.loginId)) throw new HttpError(404, "NOT_FOUND")
    const after = Number(url.searchParams.get("after") ?? 0)
    const controller = new AbortController()

    res.once("close", () => controller.abort())
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    })

    try {
      for await (const event of cli.loginEvents(
        params.loginId,
        Number.isFinite(after) && after > 0 ? after : 0,
        controller.signal,
      ))
        res.write(frame(event))
    } finally {
      res.end()
    }
  },

  "POST /api/v1/platform/mcp/login/:loginId/cancel": async ({ params, deps }) => {
    deps.hostService.mcpCli.cancelLogin(params.loginId)
    return { ok: true }
  },

  "POST /api/v1/platform/mcp/logout": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const name = text(payload.name)
    const own = readMcpScope(ctx.deps.hostService.agentDir, scope).servers.find(
      (s) => s.name === name,
    )

    await ctx.deps.hostService.mcpCli.logout(
      scope,
      name,
      scope !== "global" && own !== undefined && !own.override,
    )
    return { ok: true }
  },

  "GET /api/v1/platform/extensions": async ({ url, deps }) =>
    listExtensions(
      deps.hostService.agentDir,
      await scopeOf(url.searchParams.get("scope"), deps),
      deps.hostService.extensionAllowlist.read(),
    ),

  "GET /api/v1/platform/extensions/detail": async ({ url, deps }) => {
    const scope = await scopeOf(url.searchParams.get("scope"), deps)
    const source = await knownExtension(deps, scope, text(url.searchParams.get("path")))
    const loaded = await deps.hostService.extensionCapabilities(
      scope === "global" ? deps.hostService.agentDir : scope,
    )
    return readExtensionDetail(
      source,
      text(url.searchParams.get("locale")),
      loaded.get(extensionKey(source.view.path)),
    )
  },

  "GET /api/v1/platform/extensions/file": async ({ url, deps }) => {
    const scope = await scopeOf(url.searchParams.get("scope"), deps)
    const source = await knownExtension(deps, scope, text(url.searchParams.get("path")))
    const result = await readExtensionFile(source, url.searchParams.get("file") ?? "")

    if (result.status !== 200)
      throw new HttpError(result.status, result.status === 403 ? "FORBIDDEN" : "NOT_FOUND")
    return result.data
  },

  "PATCH /api/v1/platform/extensions/enabled": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const path = text(payload.path)

    if (typeof payload.enabled !== "boolean") throw new HttpError(400, "INVALID_REQUEST")
    const allowlist = ctx.deps.hostService.extensionAllowlist
    const view = await listExtensions(ctx.deps.hostService.agentDir, scope, allowlist.read())

    const item = [...view.extensions, ...view.builtin].find((entry) => entry.path === path)

    if (!item) throw new HttpError(403, "FORBIDDEN")
    await allowlist.set(path, payload.enabled, item.scope === "builtin")
    changed(ctx.deps, scope)
    return { ok: true as const }
  },

  "GET /api/v1/platform/skill-settings": async ({ url, deps }) =>
    listSkills(deps.hostService.agentDir, await scopeOf(url.searchParams.get("scope"), deps)),

  "GET /api/v1/platform/skill-settings/file": async ({ url, deps }) => {
    const scope = await scopeOf(url.searchParams.get("scope"), deps)
    return readSkillFile(await knownSkill(deps, scope, text(url.searchParams.get("path"))))
  },

  "GET /api/v1/platform/skill-settings/asset": async ({ url, deps }) => {
    const scope = await scopeOf(url.searchParams.get("scope"), deps)
    const path = await knownSkill(deps, scope, text(url.searchParams.get("path")))
    const result = await readSkillAsset(path, url.searchParams.get("file") ?? "")

    if (result.status !== 200)
      throw new HttpError(result.status, result.status === 403 ? "FORBIDDEN" : "NOT_FOUND")
    return result.data
  },

  "PUT /api/v1/platform/skill-settings/file": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const path = await knownSkill(ctx.deps, scope, text(payload.path))

    if (typeof payload.raw !== "string") throw new HttpError(400, "INVALID_REQUEST")

    try {
      await writeSkillFile(path, payload.raw)
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }

    changed(ctx.deps, scope)
    return { ok: true }
  },

  "POST /api/v1/platform/skill-settings": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)

    try {
      const filePath = await createSkill(
        ctx.deps.hostService.agentDir,
        scope,
        text(payload.name),
        text(payload.description),
      )

      changed(ctx.deps, scope)
      return { filePath }
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) }
    }
  },

  "PATCH /api/v1/platform/skill-settings/config": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const { enableSkillCommands, customDirs } = payload

    if (
      (enableSkillCommands !== undefined && typeof enableSkillCommands !== "boolean") ||
      (customDirs !== undefined &&
        (!Array.isArray(customDirs) || !customDirs.every((dir) => typeof dir === "string")))
    )
      throw new HttpError(400, "INVALID_REQUEST")

    try {
      await updateSkillSettings(ctx.deps.hostService.agentDir, scope, {
        ...(enableSkillCommands !== undefined ? { enableSkillCommands } : {}),
        ...(customDirs !== undefined ? { customDirs: customDirs as string[] } : {}),
      })
    } catch {
      throw new HttpError(400, "INVALID_REQUEST")
    }

    changed(ctx.deps, scope)
    return { ok: true }
  },

  "PATCH /api/v1/platform/skill-settings/enabled": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)
    const path = await knownSkill(ctx.deps, scope, text(payload.filePath))

    if (typeof payload.enabled !== "boolean") throw new HttpError(400, "INVALID_REQUEST")
    await setSkillEnabled(ctx.deps.hostService.agentDir, scope, path, payload.enabled)
    changed(ctx.deps, scope)
    return { ok: true }
  },

  "DELETE /api/v1/platform/skill-settings": async (ctx) => {
    const payload = await ctx.json()
    const scope = await scopeOf(payload.scope, ctx.deps)

    await deleteSkill(await knownSkill(ctx.deps, scope, text(payload.path)))
    changed(ctx.deps, scope)
    return { ok: true }
  },

  ...createPromptRoutes({ scopeOf, changed }),

  "GET /api/v1/platform/pi-settings": async ({ deps }) => readPiSettings(deps.hostService.agentDir),

  "PATCH /api/v1/platform/pi-settings": async (ctx) => {
    const payload = await ctx.json()
    const view = await patchPiSettings(ctx.deps.hostService.agentDir, payload)

    await ctx.deps.hostService.providers.reloadSettings()
    ctx.deps.hostService.invalidateResources()

    if ("httpProxy" in payload || "httpIdleTimeoutMs" in payload) {
      reloadProviderHttp({ agentDir: ctx.deps.hostService.agentDir })
    }

    return view
  },
} satisfies HttpRouteTable<AgentConfigDeps>
const agentConfigError: MapError = (error, route) => {
  if (error instanceof PiSettingsError) return new HttpError(error.status, error.code)
  return defaultMapError(error, route)
}
const agentConfigRouter = new HttpRouter<AgentConfigDeps>(agentConfigRoutes, agentConfigError)

export function handleAgentConfigRequest(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  deps: AgentConfigDeps,
): Promise<boolean> {
  return agentConfigRouter.handle(req, res, url, deps)
}
