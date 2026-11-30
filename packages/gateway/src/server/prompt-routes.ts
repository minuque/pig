import type { AgentConfigScope } from "@pig/protocol"
import {
  createPrompt,
  deletePrompt,
  isKnownPromptPath,
  listPrompts,
  readPromptFile,
  setPromptEnabled,
  updatePromptSettings,
  writePromptFile,
} from "../pi/prompts-config.js"
import type { PiHostService } from "../pi/service.js"
import { HttpError, type HttpDeps, type HttpRouteTable } from "./router.js"

export type PromptRouteDeps = HttpDeps & { hostService: PiHostService }

interface PromptRouteHelpers {
  scopeOf: (raw: unknown, deps: PromptRouteDeps) => Promise<AgentConfigScope>
  changed: (deps: PromptRouteDeps, scope: AgentConfigScope) => void
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

async function knownPrompt(deps: PromptRouteDeps, scope: AgentConfigScope, path: string) {
  if (!path || !(await isKnownPromptPath(deps.hostService.agentDir, scope, path))) {
    throw new HttpError(403, "FORBIDDEN")
  }

  return path
}

export function createPromptRoutes({ scopeOf, changed }: PromptRouteHelpers) {
  return {
    "GET /api/v1/platform/prompt-settings": async ({ url, deps }) =>
      listPrompts(deps.hostService.agentDir, await scopeOf(url.searchParams.get("scope"), deps)),

    "GET /api/v1/platform/prompt-settings/file": async ({ url, deps }) => {
      const scope = await scopeOf(url.searchParams.get("scope"), deps)
      return readPromptFile(await knownPrompt(deps, scope, text(url.searchParams.get("path"))))
    },

    "PUT /api/v1/platform/prompt-settings/file": async (ctx) => {
      const payload = await ctx.json()
      const scope = await scopeOf(payload.scope, ctx.deps)
      const path = await knownPrompt(ctx.deps, scope, text(payload.path))

      if (typeof payload.raw !== "string") throw new HttpError(400, "INVALID_REQUEST")

      try {
        await writePromptFile(path, payload.raw)
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }

      changed(ctx.deps, scope)
      return { ok: true }
    },

    "POST /api/v1/platform/prompt-settings": async (ctx) => {
      const payload = await ctx.json()
      const scope = await scopeOf(payload.scope, ctx.deps)

      try {
        const filePath = await createPrompt(
          ctx.deps.hostService.agentDir,
          scope,
          text(payload.name),
          text(payload.description),
          text(payload.argumentHint),
        )

        changed(ctx.deps, scope)
        return { filePath }
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
    },

    "PATCH /api/v1/platform/prompt-settings/config": async (ctx) => {
      const payload = await ctx.json()
      const scope = await scopeOf(payload.scope, ctx.deps)
      const { customDirs } = payload

      if (
        customDirs !== undefined &&
        (!Array.isArray(customDirs) || !customDirs.every((dir) => typeof dir === "string"))
      ) {
        throw new HttpError(400, "INVALID_REQUEST")
      }

      try {
        await updatePromptSettings(ctx.deps.hostService.agentDir, scope, {
          ...(customDirs !== undefined ? { customDirs: customDirs as string[] } : {}),
        })
      } catch (error) {
        if (error instanceof Error && error.message === "invalid prompt directory") {
          throw new HttpError(400, "INVALID_REQUEST")
        }

        throw error
      }

      if (scope === "global") await ctx.deps.hostService.providers.reloadSettings()
      changed(ctx.deps, scope)
      return { ok: true }
    },

    "PATCH /api/v1/platform/prompt-settings/enabled": async (ctx) => {
      const payload = await ctx.json()
      const scope = await scopeOf(payload.scope, ctx.deps)
      const path = await knownPrompt(ctx.deps, scope, text(payload.filePath))

      if (typeof payload.enabled !== "boolean") throw new HttpError(400, "INVALID_REQUEST")
      await setPromptEnabled(ctx.deps.hostService.agentDir, scope, path, payload.enabled)

      if (scope === "global") await ctx.deps.hostService.providers.reloadSettings()
      changed(ctx.deps, scope)
      return { ok: true }
    },

    "DELETE /api/v1/platform/prompt-settings": async (ctx) => {
      const payload = await ctx.json()
      const scope = await scopeOf(payload.scope, ctx.deps)

      await deletePrompt(await knownPrompt(ctx.deps, scope, text(payload.path)))
      changed(ctx.deps, scope)
      return { ok: true }
    },
  } satisfies Partial<HttpRouteTable<PromptRouteDeps>>
}
