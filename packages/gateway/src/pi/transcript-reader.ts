import type { SessionTranscriptPage, TranscriptItem } from "@pig/protocol"
import { SessionNotFoundError } from "./runtime-types.js"
import { DiskTranscripts } from "./disk-transcripts.js"
import {
  collectDescribedToolCalls,
  lightTranscript,
  lightTranscriptImages,
} from "./transcript-page.js"
import type { PiHostSession } from "./session-runtime.js"

interface TranscriptSource {
  live(
    sessionId: string,
  ): Pick<PiHostSession, "historyTranscript" | "getPhase" | "releaseIfAppended"> | undefined
  findPath(sessionId: string): Promise<string | undefined>
}

const MAX_LIGHT_CACHE = 6

export type TranscriptCursor = { known?: string | undefined; after?: string | undefined }

export class TranscriptReader {
  private readonly disk = new DiskTranscripts()
  private readonly lightCache = new Map<string, { version: string; items: TranscriptItem[] }>()

  constructor(private readonly source: TranscriptSource) {}

  async page(sessionId: string, cursor: TranscriptCursor = {}): Promise<SessionTranscriptPage> {
    const live = this.source.live(sessionId)

    if (live && !(live.getPhase() === "idle" && (await live.releaseIfAppended()))) {
      const full = live.historyTranscript()
      return withItems(full.items, cursor.after, sessionId, {
        timings: full.timings,
        hasMore: false,
        externalTurn: false,
      })
    }

    const read = await this.disk.read(await this.path(sessionId), cursor.known)

    if ("unchanged" in read) return read

    if (!cursor.after) {
      const cached = this.lightCache.get(sessionId)

      if (cached && cached.version === read.version) {
        this.lightCache.delete(sessionId)
        this.lightCache.set(sessionId, cached)
        return {
          items: cached.items,
          timings: read.timings,
          hasMore: false,
          version: read.version,
          externalTurn: read.unfinished,
        }
      }
    }

    const page = withItems(read.items, cursor.after, sessionId, {
      timings: read.timings,
      hasMore: false,
      version: read.version,
      externalTurn: read.unfinished,
    })

    if ("items" in page) {
      this.lightCache.delete(sessionId)
      this.lightCache.set(sessionId, { version: read.version, items: page.items })

      while (this.lightCache.size > MAX_LIGHT_CACHE) {
        const oldest = this.lightCache.keys().next().value

        if (oldest === undefined) break
        this.lightCache.delete(oldest)
      }
    }

    return page
  }

  async item(sessionId: string, itemId: string): Promise<TranscriptItem | undefined> {
    const found = await this.rawItem(sessionId, itemId)
    return found ? lightTranscriptImages(found, sessionId) : undefined
  }

  async image(
    sessionId: string,
    itemId: string,
    index: number,
  ): Promise<{ buffer: Buffer; mimeType: string } | undefined> {
    if (!Number.isInteger(index) || index < 0) return undefined
    const found = await this.rawItem(sessionId, itemId)

    if (!found) return undefined
    const content =
      found.role === "user" || found.role === "tool"
        ? found.content
        : found.role === "system" && found.event.kind === "extension_message"
          ? found.event.content
          : undefined
    const part = content?.[index]

    if (!part || part.type !== "image" || !/^image\/[\w.+-]+$/i.test(part.mimeType))
      return undefined
    const payload = part.data.startsWith("data:")
      ? part.data.slice(part.data.indexOf(",") + 1)
      : part.data
    return { buffer: Buffer.from(payload, "base64"), mimeType: part.mimeType }
  }

  private async rawItem(sessionId: string, itemId: string): Promise<TranscriptItem | undefined> {
    const live = this.source.live(sessionId)
    const full = live ? live.historyTranscript() : await this.disk.read(await this.path(sessionId))
    return full.items.find((item) => item.id === itemId)
  }

  private async path(sessionId: string): Promise<string> {
    const path = await this.source.findPath(sessionId)

    if (!path) throw new SessionNotFoundError(`Session ${sessionId} not found`)
    return path
  }
}

type PageMeta = Omit<Extract<SessionTranscriptPage, { items: unknown }>, "items">

function withItems(
  items: readonly TranscriptItem[],
  after: string | undefined,
  sessionId: string,
  meta: PageMeta,
): SessionTranscriptPage {
  const count = after ? prefixLength(items, after) : undefined
  return count === undefined
    ? { items: lightTranscript(items, { sessionId }), ...meta }
    : {
        append: lightTranscript(items.slice(count), {
          sessionId,
          describedToolCalls: collectDescribedToolCalls(items),
        }),
        ...meta,
      }
}

function prefixLength(items: readonly TranscriptItem[], after: string): number | undefined {
  const split = after.indexOf(":")
  const count = Number(after.slice(0, split))

  if (split < 1 || !Number.isInteger(count) || count < 1 || count > items.length) return undefined
  return items[count - 1]?.id === after.slice(split + 1) ? count : undefined
}
