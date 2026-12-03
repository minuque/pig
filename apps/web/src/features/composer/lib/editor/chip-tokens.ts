import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import { formatContextReference, type ContextReference } from "@pig/protocol"
import { basename } from "@features/composer/lib/command-menu-groups.js"
import { mentionMarkdown } from "@features/composer/lib/composer-trigger.js"
import { attachmentToken, type PromptSegment } from "@utils/prompt-segments.js"

export interface ChipJson {
  type: string
  attrs: Record<string, unknown>
}

const SKILL_PREFIX = "skill:"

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
