import { createReadStream } from "node:fs"
import { createInterface } from "node:readline"
import { ASK_ANSWERS_ENTRY, ASK_TOOL, type SessionCard } from "@pig/protocol"

const FIRST_MESSAGE_MAX_CHARS = 256

export interface IndexedSession {
  path: string
  id: string
  cwd: string
  name?: string
  firstMessage?: string
  parentSessionPath?: string
  created: Date
  modified: Date
  subagent?: true
  version: string
  card?: SessionCard
  awaitingAnswer?: true
}

type BranchNode =
  | {
      id?: string | undefined
      parentId?: string | null | undefined
      kind: "model_change"
      provider: string
      modelId: string
    }
  | { id?: string | undefined; parentId?: string | null | undefined; kind: "user" }
  | {
      id?: string | undefined
      parentId?: string | null | undefined
      kind: "assistant"
      stopReason?: string | undefined
      hasText: boolean
      toolCallIds?: string[] | undefined
      askCallIds?: string[] | undefined
    }
  | {
      id?: string | undefined
      parentId?: string | null | undefined
      kind: "toolResult"
      toolCallId: string
    }
  | { id?: string | undefined; parentId?: string | null | undefined; kind: "note" }
  | { id?: string | undefined; parentId?: string | null | undefined; kind: "other" }

const parse = (line: string): Record<string, unknown> | undefined => {
  if (!line.trim()) return undefined

  try {
    const value: unknown = JSON.parse(line)
    return value && typeof value === "object" ? (value as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

function messageText(message: Record<string, unknown>): string {
  const content = message.content

  if (typeof content === "string") return content

  if (!Array.isArray(content)) return ""
  return content
    .filter((block): block is { type: "text"; text: string } => block?.type === "text")
    .map((block) => block.text)
    .join(" ")
}

function hasAssistantText(message: Record<string, unknown>): boolean {
  const content = message.content

  if (typeof content === "string") return content.length > 0

  if (!Array.isArray(content)) return false
  return content.some(
    (block) =>
      block &&
      typeof block === "object" &&
      (block as { type?: unknown }).type === "text" &&
      typeof (block as { text?: unknown }).text === "string" &&
      (block as { text: string }).text.length > 0,
  )
}

function assistantToolCallIds(message: Record<string, unknown>): string[] | undefined {
  const content = message.content

  if (!Array.isArray(content)) return undefined
  const ids: string[] = []

  for (const block of content) {
    if (
      block &&
      typeof block === "object" &&
      (block as { type?: unknown }).type === "toolCall" &&
      typeof (block as { id?: unknown }).id === "string"
    )
      ids.push((block as { id: string }).id)
  }

  return ids.length > 0 ? ids : undefined
}

function activityTime(entry: Record<string, unknown>): number | undefined {
  const message = entry.message as Record<string, unknown> | undefined

  if (!message || (message.role !== "user" && message.role !== "assistant")) return undefined

  if (typeof message.timestamp === "number") return message.timestamp
  const at = new Date(String(entry.timestamp)).getTime()
  return Number.isNaN(at) ? undefined : at
}

function trimFirstMessage(text: string): string | undefined {
  if (!text) return undefined
  return text.length > FIRST_MESSAGE_MAX_CHARS ? text.slice(0, FIRST_MESSAGE_MAX_CHARS) : text
}

function askCallIds(message: Record<string, unknown>): string[] | undefined {
  const content = message.content

  if (!Array.isArray(content)) return undefined
  const ids = content.flatMap((block) => {
    const call = block as { type?: unknown; name?: unknown; id?: unknown } | null
    return call?.type === "toolCall" && call.name === ASK_TOOL && typeof call.id === "string"
      ? [call.id]
      : []
  })
  return ids.length > 0 ? ids : undefined
}

function answeredAskId(entry: Record<string, unknown>): string | undefined {
  if (entry.type === "custom" && entry.customType === ASK_ANSWERS_ENTRY) {
    const id = (entry.data as { toolCallId?: unknown } | undefined)?.toolCallId
    return typeof id === "string" ? id : undefined
  }

  const message = entry.type === "message" ? (entry.message as Record<string, unknown>) : undefined

  if (message?.role !== "toolResult" || typeof message.toolCallId !== "string") return undefined
  const details = message.details as { answers?: unknown; cancelled?: unknown } | undefined
  return Array.isArray(details?.answers) || details?.cancelled === true
    ? message.toolCallId
    : undefined
}

function toBranchNode(entry: Record<string, unknown>): BranchNode {
  const id = typeof entry.id === "string" ? entry.id : undefined
  const parentId = typeof entry.parentId === "string" ? entry.parentId : null

  if (
    entry.type === "model_change" &&
    typeof entry.provider === "string" &&
    typeof entry.modelId === "string"
  ) {
    return { id, parentId, kind: "model_change", provider: entry.provider, modelId: entry.modelId }
  }

  if (entry.type === "message") {
    const message = entry.message as Record<string, unknown> | undefined

    if (message?.role === "user") return { id, parentId, kind: "user" }

    if (message?.role === "assistant") {
      const toolCallIds = assistantToolCallIds(message)
      return {
        id,
        parentId,
        kind: "assistant",
        ...(typeof message.stopReason === "string" ? { stopReason: message.stopReason } : {}),
        hasText: hasAssistantText(message),
        ...(toolCallIds ? { toolCallIds } : {}),
        ...(askCallIds(message) ? { askCallIds: askCallIds(message) } : {}),
      }
    }

    if (message?.role === "toolResult" && typeof message.toolCallId === "string")
      return { id, parentId, kind: "toolResult", toolCallId: message.toolCallId }

    if (message) return { id, parentId, kind: "note" }
  }

  if (entry.type === "custom_message") return { id, parentId, kind: "note" }

  return { id, parentId, kind: "other" }
}

function awaitingAnswer(branch: readonly BranchNode[], answered: ReadonlySet<string>): boolean {
  for (let index = branch.length - 1; index >= 0; index -= 1) {
    const node = branch[index]!

    if (node.kind === "other" || node.kind === "model_change" || node.kind === "toolResult")
      continue

    if (node.kind === "assistant" && !node.hasText && !node.toolCallIds) continue
    return node.kind === "assistant" && !!node.askCallIds?.some((id) => !answered.has(id))
  }

  return false
}

function currentBranch(nodes: readonly BranchNode[]): BranchNode[] {
  let branch: BranchNode[]
  const last = nodes.at(-1)

  if (last?.id) {
    const byId = new Map<string, BranchNode>()

    for (const node of nodes) {
      if (node.id) byId.set(node.id, node)
    }

    const walked: BranchNode[] = []
    const visited = new Set<string>()
    let current: BranchNode | undefined = last

    while (current) {
      if (current.id) {
        if (visited.has(current.id)) break
        visited.add(current.id)
      }

      walked.push(current)
      current = current.parentId ? byId.get(current.parentId) : undefined
    }

    walked.reverse()
    branch = walked
  } else {
    branch = nodes as BranchNode[]
  }

  return branch
}

function computeBranchCard(
  sessionId: string,
  branch: readonly BranchNode[],
  firstMessage?: string,
): SessionCard {
  let model: { provider: string; id: string } | undefined
  let messageCount = 0
  const seenToolCalls = new Set<string>()

  for (const node of branch) {
    if (node.kind === "model_change") {
      model = { provider: node.provider, id: node.modelId }
      continue
    }

    if (node.kind === "user") {
      messageCount += 1
      continue
    }

    if (node.kind === "assistant") {
      if (node.toolCallIds) {
        for (const callId of node.toolCallIds) seenToolCalls.add(callId)
      }

      const skipped =
        (node.stopReason === "error" || node.stopReason === "aborted") && !node.hasText

      if (!skipped) messageCount += 1
      continue
    }

    if (node.kind === "toolResult" && seenToolCalls.has(node.toolCallId)) messageCount += 1
  }

  return {
    id: sessionId,
    messageCount,
    ...(model ? { model } : {}),
    ...(firstMessage ? { firstMessage } : {}),
  }
}

class SessionScanner {
  private header: Record<string, unknown> | undefined
  private rejected = false
  private name: string | undefined
  private firstMessage: string | undefined
  private modified: number | undefined
  private subagent = false
  private readonly nodes: BranchNode[] = []
  private readonly answeredAsks = new Set<string>()

  feed(line: string): boolean {
    if (this.rejected) return false

    if (!this.header) {
      const entry = parse(line)

      if (!entry) return true

      if (entry.type !== "session" || typeof entry.id !== "string") {
        this.rejected = true
        return false
      }

      this.header = entry
      return true
    }

    const entry = parse(line)

    if (!entry) return true

    if (!this.subagent && entry.type === "custom" && entry.customType === "pig.subagent")
      this.subagent = true

    if (entry.type === "session_info") {
      this.name = typeof entry.name === "string" ? entry.name.trim() || undefined : undefined
    } else if (entry.type === "message") {
      const time = activityTime(entry)

      if (time !== undefined) this.modified = time

      if (!this.firstMessage) {
        const message = entry.message as Record<string, unknown> | undefined

        if (message?.role === "user") this.firstMessage = trimFirstMessage(messageText(message))
      }
    }

    const answered = answeredAskId(entry)

    if (answered) this.answeredAsks.add(answered)
    this.nodes.push(toBranchNode(entry))
    return true
  }

  finish(path: string, mtime: Date, version: string): IndexedSession | undefined {
    const header = this.header

    if (this.rejected || !header || typeof header.id !== "string") return undefined
    const created = new Date(String(header.timestamp))
    const fallbackModified = Number.isNaN(created.getTime()) ? mtime : created
    const branch = currentBranch(this.nodes)
    return {
      path,
      id: header.id,
      cwd: typeof header.cwd === "string" ? header.cwd : "",
      ...(this.name ? { name: this.name } : {}),
      ...(this.firstMessage ? { firstMessage: this.firstMessage } : {}),
      ...(typeof header.parentSession === "string"
        ? { parentSessionPath: header.parentSession }
        : {}),
      created,
      version,
      ...(this.subagent ? { subagent: true as const } : {}),
      modified: new Date(this.modified ?? fallbackModified.getTime()),
      card: computeBranchCard(header.id, branch, this.firstMessage),
      ...(awaitingAnswer(branch, this.answeredAsks) ? { awaitingAnswer: true as const } : {}),
    }
  }
}

export function indexSessionText(
  path: string,
  text: string,
  mtime: Date,
  version = "",
): IndexedSession | undefined {
  const scanner = new SessionScanner()

  for (const line of text.split("\n")) {
    if (!scanner.feed(line)) return undefined
  }

  return scanner.finish(path, mtime, version)
}

export async function indexSessionStream(
  path: string,
  mtime: Date,
  version: string,
): Promise<IndexedSession | undefined> {
  const scanner = new SessionScanner()
  const stream = createReadStream(path, { encoding: "utf8" })
  const rl = createInterface({ input: stream, crlfDelay: Infinity })

  try {
    for await (const line of rl) {
      if (!scanner.feed(line)) return undefined
    }
  } finally {
    rl.close()
    stream.destroy()
  }

  return scanner.finish(path, mtime, version)
}
