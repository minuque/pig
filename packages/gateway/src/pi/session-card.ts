import { SessionManager, type SessionEntry } from "@earendil-works/pi-coding-agent"
import type { SessionCard, TranscriptItem } from "@pig/protocol"
import type { IndexedSession } from "./session-index.js"
import { TranscriptProjection } from "./transcript.js"

function transcriptText(item: TranscriptItem): string {
  if (item.role === "task" || item.role === "system") return ""
  return item.content
    .filter((block): block is { type: "text"; text: string } => block.type === "text")
    .map((block) => block.text)
    .join("")
}

function isRetryErrorItem(item: TranscriptItem): boolean {
  if (item.role !== "assistant") return false

  if (item.status !== "error" && item.status !== "aborted") return false
  return transcriptText(item).length === 0
}

function conversationItemCount(items: readonly TranscriptItem[]): number {
  let count = 0

  for (const item of items) {
    if (item.role !== "user" && item.role !== "assistant" && item.role !== "tool") continue

    if (isRetryErrorItem(item)) continue
    count += 1
  }

  return count
}

export function conversationMessageCount(entries: readonly SessionEntry[]): number {
  return conversationItemCount(new TranscriptProjection().transcript(entries))
}

export function modelFromBranch(
  entries: readonly SessionEntry[],
): { provider: string; id: string } | undefined {
  let model: { provider: string; id: string } | undefined

  for (const entry of entries) {
    if (entry.type !== "model_change") continue
    model = { provider: entry.provider, id: entry.modelId }
  }

  return model
}

export function outcomeFromBranch(
  entries: readonly SessionEntry[],
): "complete" | "error" | undefined {
  const items = new TranscriptProjection().transcript(entries)

  for (let index = items.length - 1; index >= 0; index -= 1) {
    const item = items[index]

    if (item?.role !== "assistant") continue
    return item.status === "error" ? "error" : "complete"
  }

  return undefined
}

function cardOf(info: IndexedSession): SessionCard {
  if (info.card) return info.card

  try {
    const branch = SessionManager.open(info.path).getBranch()
    const model = modelFromBranch(branch)
    const items = new TranscriptProjection().transcript(branch)
    let outcome: "complete" | "error" | undefined

    for (let index = items.length - 1; index >= 0; index -= 1) {
      const item = items[index]

      if (item?.role !== "assistant") continue
      outcome = item.status === "error" ? "error" : "complete"
      break
    }

    return {
      id: info.id,
      messageCount: conversationItemCount(items),
      ...(model ? { model } : {}),
      ...(outcome ? { outcome } : {}),
    }
  } catch {
    return { id: info.id, messageCount: 0 }
  }
}

export class SessionCardCache {
  private readonly cache = new Map<string, { version: string; card: SessionCard }>()

  list(infos: readonly IndexedSession[]): SessionCard[] {
    const live = new Set(infos.map((info) => info.path))

    for (const path of this.cache.keys()) if (!live.has(path)) this.cache.delete(path)
    return infos.map((info) => {
      const cached = this.cache.get(info.path)

      if (cached?.version === info.version) return cached.card
      const card = cardOf(info)
      this.cache.set(info.path, { version: info.version, card })
      return card
    })
  }
}
