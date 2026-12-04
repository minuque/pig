const NOTE =
  /\s*\[Attached (?:image|file|document) "([^"\n]+)" is saved at: ([^\]\n]+?)(?: \(text extracted to: [^)\n]+\))?\]/gu

import type { AttachedFile } from "@features/session/lib/transcript-text.js"

export type AttachmentNotePart =
  | { kind: "text"; text: string }
  | ({ kind: "attachment" } & AttachedFile)

export function splitAttachmentNotes(text: string): AttachmentNotePart[] {
  const parts: AttachmentNotePart[] = []
  let last = 0

  for (const match of text.matchAll(NOTE)) {
    const before = text.slice(last, match.index)

    if (before) parts.push({ kind: "text", text: `${before} ` })
    parts.push({ kind: "attachment", name: match[1]!, path: match[2]! })
    last = match.index + match[0].length
  }

  const rest = text.slice(last)

  if (rest) parts.push({ kind: "text", text: rest })
  return parts
}

export function splitAttachmentNames(
  text: string,
  attachments: readonly AttachedFile[],
): AttachmentNotePart[] {
  const found: { index: number; file: AttachedFile }[] = []
  const taken = (index: number, length: number) =>
    found.some((hit) => index < hit.index + hit.file.name.length && hit.index < index + length)

  for (const file of attachments) {
    let index = text.indexOf(file.name)

    while (index !== -1 && taken(index, file.name.length))
      index = text.indexOf(file.name, index + 1)
    if (index !== -1) found.push({ index, file })
  }

  found.sort((left, right) => left.index - right.index)
  const parts: AttachmentNotePart[] = []
  let last = 0

  for (const { index, file } of found) {
    if (index > last) parts.push({ kind: "text", text: text.slice(last, index) })
    parts.push({ kind: "attachment", ...file })
    last = index + file.name.length
  }

  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) })
  return parts
}
