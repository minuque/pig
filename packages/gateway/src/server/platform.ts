import type { IncomingMessage, ServerResponse } from "node:http"
import { localEnvironment } from "@pig/environment"
import { AttachmentError, type AttachmentErrorCode, sanitizeMimeType } from "../pi/attachments.js"
import { isContextPreviewKey } from "../pi/context-usage.js"
import { GatewayError, SessionNotFoundError } from "../pi/runtime-types.js"
import type { PiHostService } from "../pi/service.js"
import type { DirectoryPort } from "../system/directory.js"
import { readGitDiff } from "../system/git-diff.js"
import {
  PreferencesCorruptedError,
  PreferencesError,
  type PreferencesStore,
} from "../system/preferences.js"
import {
  SessionArchivesCorruptedError,
  SessionArchivesError,
  type SessionArchivesStore,
} from "../system/session-archives.js"
import { fsRoutes } from "./fs-routes.js"
import {
  HttpError,
  HttpRouter,
  type HttpDeps,
  type HttpRouteTable,
  type MapError,
  defaultMapError,
} from "./router.js"

export type PlatformRequestDeps = HttpDeps & {
  hostService: PiHostService
  platformPort: DirectoryPort
  preferences: PreferencesStore
  sessionArchives: SessionArchivesStore
}

function attachmentStatus(code: AttachmentErrorCode): number {
  return code === "PAYLOAD_TOO_LARGE" ? 413 : 400
}

const platformRoutes = {
  "POST /api/v1/platform/select-directory": async (ctx) => {
    const { hostService, platformPort } = ctx.deps
    const payload = await ctx.json().catch((): Record<string, unknown> => ({}))
    const input =
      platformPort.requiresManualInput && typeof payload.path === "string"
        ? payload.path
        : undefined

    if (platformPort.requiresManualInput && !input) return { path: null, requiresManualInput: true }

    const path = input
      ? await platformPort.validateDirectory(input)
      : await platformPort.selectDirectory()

    if (path) await hostService.authorizeWorkspace(path)
    return { path: path ?? null, requiresManualInput: false }
  },

  "POST /api/v1/platform/warm-workspace": async (ctx) => {
    const { hostService } = ctx.deps
    const payload = await ctx.json()
    const path = typeof payload.path === "string" ? payload.path.trim() : ""

    if (!path || !(await hostService.isKnownWorkspace(path))) throw new HttpError(403, "FORBIDDEN")

    hostService.prepareWorkspace(path)
    return { ok: true }
  },

  "GET /api/v1/platform/preferences": async ({ deps }) => deps.preferences.read(),

  "PATCH /api/v1/platform/preferences": async (ctx) => ({
    preferences: await ctx.deps.preferences.patch(await ctx.json()),
  }),

  "GET /api/v1/platform/session-archives": async ({ deps }) => deps.sessionArchives.read(),

  "PATCH /api/v1/platform/session-archives": async (ctx) => ({
    archives: await ctx.deps.sessionArchives.patch(await ctx.json()),
  }),

  "GET /api/v1/platform/session-cards": async ({ deps }) => ({
    cards: await deps.hostService.listSessionCards(),
  }),

  "GET /api/v1/platform/context-usage": async ({ url, deps }) => {
    const sessionId = url.searchParams.get("sessionId") ?? ""
    const previewParam = url.searchParams.get("preview")

    if (!sessionId) throw new HttpError(400, "INVALID_REQUEST")

    if (previewParam && !isContextPreviewKey(previewParam))
      throw new HttpError(400, "INVALID_REQUEST")

    const usage = deps.hostService.contextUsage(
      sessionId,
      isContextPreviewKey(previewParam) ? previewParam : undefined,
    )
    return { usage: usage ?? null, preview: usage?.preview ?? null }
  },

  "GET /api/v1/platform/transcript/item": async ({ url, deps }) => {
    const sessionId = url.searchParams.get("sessionId") ?? ""
    const id = url.searchParams.get("id") ?? ""

    if (!sessionId || !id) throw new HttpError(400, "INVALID_REQUEST")
    const item = await deps.hostService.transcriptItem(sessionId, id)

    if (!item) throw new HttpError(404, "NOT_FOUND")
    return { item }
  },

  "GET /api/v1/platform/transcript/image": async ({ url, res, deps }) => {
    const sessionId = url.searchParams.get("sessionId") ?? ""
    const itemId = url.searchParams.get("itemId") ?? ""
    const rawIndex = url.searchParams.get("index") ?? ""
    const index = Number(rawIndex)

    if (!sessionId || !itemId || rawIndex === "" || !Number.isInteger(index) || index < 0)
      throw new HttpError(400, "INVALID_REQUEST")
    const image = await deps.hostService.transcriptImage(sessionId, itemId, index)

    if (!image) throw new HttpError(404, "NOT_FOUND")
    res.writeHead(200, {
      "Content-Type": image.mimeType,
      "Content-Length": String(image.buffer.length),
      "Cache-Control": "private, max-age=3600, immutable",
      "Content-Security-Policy": "sandbox",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    })
    res.end(image.buffer)
  },

  "GET /api/v1/platform/sessions/:sessionId/export": async ({ url, res, params, deps }) => {
    const format = url.searchParams.get("format")

    if (format !== "jsonl" && format !== "html") throw new HttpError(400, "INVALID_REQUEST")
    const file = await deps.hostService.exportSession(params.sessionId, format)

    res.writeHead(200, {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    })
    res.end(file.content)
  },

  "GET /api/v1/platform/transcript": async ({ url, deps }) => {
    const sessionId = url.searchParams.get("sessionId") ?? ""

    if (!sessionId) throw new HttpError(400, "INVALID_REQUEST")
    const known = url.searchParams.get("known") ?? undefined
    const after = url.searchParams.get("after") ?? undefined
    return deps.hostService.sessionTranscript(sessionId, { known, after })
  },

  "POST /api/v1/platform/rename-session": async (ctx) => {
    const payload = await ctx.json()
    const id = typeof payload.id === "string" ? payload.id : ""

    if (!id) throw new HttpError(400, "INVALID_REQUEST")
    await ctx.deps.hostService.renameSession(
      id,
      typeof payload.name === "string" ? payload.name : "",
    )
    return { ok: true }
  },

  "POST /api/v1/platform/delete-session": async (ctx) => {
    const payload = await ctx.json()
    const id = typeof payload.id === "string" ? payload.id : ""

    if (!id) throw new HttpError(400, "INVALID_REQUEST")
    await ctx.deps.hostService.deleteSession(id)
    await ctx.deps.sessionArchives.remove(id)
    return { ok: true }
  },

  "GET /api/v1/platform/files": async ({ req, url, deps }) => {
    const cwd = url.searchParams.get("cwd")?.trim() ?? ""

    if (!cwd || !(await deps.hostService.isKnownWorkspace(cwd)))
      throw new HttpError(403, "FORBIDDEN")

    const controller = new AbortController()

    req.once("close", () => controller.abort())

    const entries = await localEnvironment.search(cwd, url.searchParams.get("q") ?? "", {
      signal: controller.signal,
    })
    return { entries }
  },

  "GET /api/v1/platform/skills": async ({ url, deps }) => {
    const cwd = url.searchParams.get("cwd")?.trim() ?? ""
    const sessionId = url.searchParams.get("sessionId")?.trim() || undefined

    if (!cwd || !(await deps.hostService.isKnownWorkspace(cwd)))
      throw new HttpError(403, "FORBIDDEN")
    return deps.hostService.workspaceCommands(cwd, sessionId)
  },

  "GET /api/v1/platform/git/diff": async ({ url, deps }) => {
    const cwd = url.searchParams.get("cwd")?.trim() ?? ""

    if (!cwd || !(await deps.hostService.isKnownWorkspace(cwd)))
      throw new HttpError(403, "FORBIDDEN")
    return { diff: await readGitDiff(cwd) }
  },

  "POST /api/v1/platform/attachments/stage": async (ctx) => {
    const { attachments } = ctx.deps.hostService
    const params = ctx.url.searchParams

    try {
      const { id } = await attachments.stage({
        batch: params.get("batch") ?? "",
        name: params.get("name") ?? "",
        mimeType: sanitizeMimeType(params.get("mimeType") ?? ""),
        stream: ctx.req,
      })
      return { id }
    } catch (error) {
      if (error instanceof AttachmentError)
        throw new HttpError(attachmentStatus(error.code), error.code)
      throw error
    }
  },

  "POST /api/v1/platform/attachments/discard": async (ctx) => {
    const payload = await ctx.json()
    const batch = typeof payload.batch === "string" ? payload.batch : ""

    if (!batch) throw new HttpError(400, "INVALID_REQUEST")
    await ctx.deps.hostService.attachments.discard(batch)
    return { ok: true }
  },
} satisfies HttpRouteTable<PlatformRequestDeps>
const platformError: MapError = (error, route) => {
  if (error instanceof SessionNotFoundError) return new HttpError(404, "NOT_FOUND")

  if (error instanceof PreferencesError) return new HttpError(400, "INVALID_REQUEST")

  if (error instanceof PreferencesCorruptedError) return new HttpError(409, "PREFERENCES_CORRUPTED")

  if (error instanceof SessionArchivesError) return new HttpError(400, "INVALID_REQUEST")

  if (error instanceof SessionArchivesCorruptedError)
    return new HttpError(409, "SESSION_ARCHIVES_CORRUPTED")

  if (error instanceof GatewayError) {
    if (error.code === "busy") return new HttpError(409, "BUSY")

    if (error.code === "invalid_request") return new HttpError(400, "INVALID_REQUEST")
  }

  return defaultMapError(error, route)
}
const platformRouter = new HttpRouter<PlatformRequestDeps>(
  { ...platformRoutes, ...fsRoutes },
  platformError,
)

export function handlePlatformRequest(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  deps: PlatformRequestDeps,
): Promise<boolean> {
  return platformRouter.handle(req, res, url, deps)
}
