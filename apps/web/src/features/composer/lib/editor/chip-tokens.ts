import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import {
  CONTEXT_LABEL_MAX,
  contextReferenceAt,
  formatContextReference,
  sanitizeContextLabel,
  type ContextReference,
} from "@pig/protocol"
import { basename } from "@features/composer/lib/command-menu-groups.js"
import { BLOCK_PREFIX, mentionMarkdown } from "@features/composer/lib/composer-trigger.js"
import { codeSpanAt } from "@features/composer/lib/editor/rich-text.js"

export type PromptSegment =
  | { type: "text"; text: string }
  | { type: "mention"; path: string; source: string }
  | { type: "command"; name: string; skill: boolean; source: string }
  | { type: "context"; reference: ContextReference; source: string }
  | { type: "attachment"; id: string; name: string; source: string }

export interface ChipJson {
  type: string
  attrs: Record<string, unknown>
}

const SKILL_PREFIX = "skill:"
const PATH_TOKEN = /^[\w./\\~:+-]+$/u
const EXTENSION = /\.[A-Za-z0-9]+$/u
const COMMAND = /^\/([^\s/]+)(?=\s|$)/u
const COMMAND_NAME = /^[A-Za-z0-9][\w.-]*$/u
const ATTACHMENT = String.raw`\[([^[\]\n]{1,${CONTEXT_LABEL_MAX}})\]\(pig-attachment:([\w-]{1,64})\)`
const ATTACHMENT_AT = new RegExp(`^${ATTACHMENT}`, "u")
const ATTACHMENT_ALL = new RegExp(ATTACHMENT, "gu")
const ATTACHMENT_SPACED = new RegExp(`${ATTACHMENT} ?`, "gu")

export function attachmentToken(id: string, name: string): string {
  return `[${sanitizeContextLabel(name, "attachment")}](pig-attachment:${id})`
}

export function attachmentTokenIds(text: string): Set<string> {
  return new Set(Array.from(text.matchAll(ATTACHMENT_ALL), (match) => match[2]!))
}

export function withoutAttachmentToken(text: string, id: string): string {
  return text.replace(ATTACHMENT_SPACED, (source, _name: string, tokenId: string) =>
    tokenId === id ? "" : source,
  )
}

export function withoutAttachmentTokens(text: string): string {
  return text.replace(ATTACHMENT_ALL, "")
}

export function attachmentTokensAsNames(text: string): string {
  return text.replace(ATTACHMENT_ALL, (_source, name: string) => name)
}

function looksLikePath(token: string): boolean {
  if (!PATH_TOKEN.test(token) || token.endsWith("/")) return false
  return token.includes("/") || EXTENSION.test(token)
}

function unquote(value: string): string {
  try {
    return JSON.parse(`"${value}"`) as string
  } catch {
    return value
  }
}

function mentionAt(text: string, start: number): PromptSegment | undefined {
  if (text[start + 1] === '"') {
    const quoted = /^"((?:[^"\\\n]|\\.)*)"/u.exec(text.slice(start + 1))

    if (!quoted) return undefined
    const path = unquote(quoted[1] ?? "")

    if (!path.trim()) return undefined
    return { type: "mention", path, source: `@${quoted[0]}` }
  }

  const bare = /^[^\s@]+/u.exec(text.slice(start + 1))?.[0] ?? ""

  if (!looksLikePath(bare)) return undefined
  return { type: "mention", path: bare, source: `@${bare}` }
}

function commandAt(text: string, start: number, lineStart: number): PromptSegment | undefined {
  if (!BLOCK_PREFIX.test(text.slice(lineStart, start))) return undefined
  const raw = COMMAND.exec(text.slice(start))?.[1]

  if (!raw) return undefined
  const skill = raw.startsWith(SKILL_PREFIX)
  const name = skill ? raw.slice(SKILL_PREFIX.length) : raw

  if (!COMMAND_NAME.test(name)) return undefined
  return { type: "command", name, skill, source: `/${raw}` }
}

function contextAt(text: string, start: number): PromptSegment | undefined {
  const match = contextReferenceAt(text, start)
  return match && { type: "context", reference: match.reference, source: match.source }
}

function attachmentAt(text: string, start: number): PromptSegment | undefined {
  const match = ATTACHMENT_AT.exec(text.slice(start))
  return match
    ? { type: "attachment", id: match[2]!, name: match[1]!, source: match[0] }
    : undefined
}

function codeSpanEnd(text: string, index: number): number {
  const span = codeSpanAt(text, index)

  if (span) return span.end
  let end = index

  while (text[end] === "`") end += 1
  return end
}

export function splitPromptSegments(text: string): PromptSegment[] {
  const segments: PromptSegment[] = []
  let plain = ""
  let lineStart = 0
  let index = 0
  const flush = () => {
    if (plain) segments.push({ type: "text", text: plain })
    plain = ""
  }

  while (index < text.length) {
    const char = text[index]!
    let token: PromptSegment | undefined

    if (char === "\\" || char === "`") {
      const end = char === "\\" ? index + 2 : codeSpanEnd(text, index)

      plain += text.slice(index, end)
      index = end
      continue
    }

    if (char === "\n") lineStart = index + 1

    if (char === "@" && (index === 0 || /\s/u.test(text[index - 1]!)))
      token = mentionAt(text, index)

    if (char === "/") token = commandAt(text, index, lineStart)

    if (char === "[") token = contextAt(text, index) ?? attachmentAt(text, index)

    if (!token || token.type === "text") {
      plain += char
      index += 1
      continue
    }

    flush()
    segments.push(token)
    index += token.source.length
  }

  flush()
  return segments
}

export function chipJson(segment: Exclude<PromptSegment, { type: "text" }>): ChipJson {
  if (segment.type === "mention") {
    return { type: "fileMention", attrs: { path: segment.path, label: basename(segment.path) } }
  }

  if (segment.type === "context")
    return { type: "contextReference", attrs: { ...segment.reference } }

  if (segment.type === "attachment") {
    return { type: "attachmentChip", attrs: { id: segment.id, name: segment.name } }
  }

  return {
    type: "commandChip",
    attrs: { name: segment.name, kind: segment.skill ? "skill" : null },
  }
}

export function chipSource(node: ProseMirrorNode): string {
  const attrs = node.attrs as Record<string, unknown>

  if (node.type.name === "fileMention") return mentionMarkdown(String(attrs["path"] ?? ""))

  if (node.type.name === "contextReference") {
    return formatContextReference(contextReferenceAttrs(attrs))
  }

  if (node.type.name === "attachmentChip") {
    return attachmentToken(String(attrs["id"] ?? ""), String(attrs["name"] ?? ""))
  }

  if (node.type.name === "commandChip") {
    const name = String(attrs["name"] ?? "")
    return attrs["kind"] === "skill" ? `/${SKILL_PREFIX}${name}` : `/${name}`
  }

  return ""
}

export function contextReferenceAttrs(attrs: Record<string, unknown>): ContextReference {
  const sessionId = String(attrs["sessionId"] ?? "")
  const label = String(attrs["label"] ?? "")

  if (attrs["kind"] !== "reply") return { kind: "session", sessionId, label }
  const comment = typeof attrs["comment"] === "string" ? attrs["comment"].trim() : ""
  return {
    kind: "reply",
    sessionId,
    entryId: String(attrs["entryId"] ?? ""),
    text: String(attrs["text"] ?? ""),
    label,
    ...(comment ? { comment } : {}),
  }
}

function attachmentChipIds(doc: ProseMirrorNode): Set<string> {
  const ids = new Set<string>()

  doc.descendants((node) => {
    if (node.type.name === "attachmentChip") ids.add(String(node.attrs["id"] ?? ""))
  })
  return ids
}

export function removedAttachmentIds(before: ProseMirrorNode, after: ProseMirrorNode): string[] {
  const kept = attachmentChipIds(after)
  return [...attachmentChipIds(before)].filter((id) => !kept.has(id))
}

export function isChipNode(node: ProseMirrorNode | null | undefined): boolean {
  return !!node && node.isInline && node.isAtom && !node.isText
}
