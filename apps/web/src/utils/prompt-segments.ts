import {
  CONTEXT_LABEL_MAX,
  contextReferenceAt,
  sanitizeContextLabel,
  type ContextReference,
} from "@pig/protocol"

export const BLOCK_PREFIX =
  /^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?|>[ \t]?|#{1,6}[ \t]+)*$/u

export type PromptSegment =
  | { type: "text"; text: string }
  | { type: "mention"; path: string; source: string }
  | { type: "command"; name: string; skill: boolean; source: string }
  | { type: "context"; reference: ContextReference; source: string }
  | { type: "attachment"; id: string; name: string; source: string }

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

export interface CodeSpan {
  end: number
  contentStart: number
  contentEnd: number
}

export function backtickRun(text: string, index: number): number {
  let end = index

  while (text[end] === "`") end += 1
  return end - index
}

export function codeSpanAt(text: string, index: number): CodeSpan | null {
  const run = backtickRun(text, index)
  let cursor = index + run

  while (cursor < text.length) {
    const close = text.indexOf("`", cursor)
    const lineEnd = text.indexOf("\n", cursor)

    if (close === -1 || (lineEnd !== -1 && lineEnd < close)) return null
    const length = backtickRun(text, close)

    if (length === run) {
      const content = text.slice(index + run, close)
      const strip = content.length > 1 && /^ [\s\S]* $/.test(content) && /[^ ]/.test(content)
      const pad = strip ? 1 : 0
      return { end: close + run, contentStart: index + run + pad, contentEnd: close - pad }
    }

    cursor = close + length
  }

  return null
}

const EXTENSIONLESS_FILES = new Set([
  "makefile",
  "gnumakefile",
  "make",
  "justfile",
  "dockerfile",
  "license",
  "readme",
  "procfile",
  "gemfile",
  "rakefile",
  "brewfile",
  "caddyfile",
  "vagrantfile",
  "jenkinsfile",
  "cmakelists",
  "changelog",
  "authors",
  "notice",
  "owners",
  "codeowners",
])
export function isDirectoryMentionPath(path: string): boolean {
  if (!path) return false

  if (path.endsWith("/")) return true
  const base = path.split("/").filter(Boolean).pop() ?? path

  if (base.includes(".")) return false
  return !EXTENSIONLESS_FILES.has(base.toLowerCase())
}
export function mentionLanguage(path: string): string {
  const base = path.split("/").filter(Boolean).pop() ?? path
  const dot = base.lastIndexOf(".")
  return (dot > 0 ? base.slice(dot + 1) : base).toLowerCase()
}
