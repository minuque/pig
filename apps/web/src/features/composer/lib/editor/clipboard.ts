import type { Editor, JSONContent } from "@tiptap/core"
import { NodeSelection, TextSelection } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import { splitPromptSegments } from "@features/composer/lib/editor/chip-tokens.js"
import { buildTiptapContent } from "@features/composer/lib/editor/doc-parse.js"
import { markdownOffsetAt } from "@features/composer/lib/editor/doc-offset.js"
import {
  serializeEditorDoc,
  serializeSelection,
} from "@features/composer/lib/editor/doc-serialize.js"
import { MARKDOWN_SOURCE_MARK } from "@features/composer/lib/editor/rich-text.js"
import { collapseShownMarkdownSource } from "@features/composer/lib/editor/source-ranges.js"
import { markAsClipboardEdit } from "@features/composer/lib/editor/undo-grouping.js"

export const COMPOSER_CLIPBOARD_MIME = "application/x-pig-composer"
const NESTED = new Set(["listItem", "taskItem", "blockquote"])
const PASTE_MAX_LINES = 300
const PASTE_MAX_BYTES = 12_288
let pasteSeq = 0

export function handlePromptPaste(
  editor: Editor,
  event: ClipboardEvent,
  shiftHeld: boolean,
  onFiles: (files: File[]) => void,
  extractFiles: (data: DataTransfer | null) => File[],
): boolean {
  const files = extractFiles(event.clipboardData)

  if (files.length) {
    onFiles(files)
    return true
  }

  if (shiftHeld) return false
  const text = event.clipboardData?.getData("text/plain") ?? ""
  const oversize =
    text.length > 0 &&
    (text.split("\n").length > PASTE_MAX_LINES ||
      new TextEncoder().encode(text).length > PASTE_MAX_BYTES)

  if (oversize) {
    pasteSeq += 1
    onFiles([new File([text], `pasted-${pasteSeq}.txt`, { type: "text/plain" })])
    return true
  }

  if (!event.clipboardData) return false
  event.preventDefault()
  return pasteMarkdown(editor, editor.view, event.clipboardData)
}

export function copySelection(view: EditorView, event: ClipboardEvent, cut: boolean): boolean {
  const { clipboardData } = event
  const { from, to } = view.state.selection

  if (!clipboardData || from === to || (cut && !view.editable)) return false
  const text = serializeSelection(view.state.doc, from, to)

  event.preventDefault()
  clipboardData.setData("text/plain", text)
  clipboardData.setData(COMPOSER_CLIPBOARD_MIME, text)

  if (cut) view.dispatch(markAsClipboardEdit(view.state.tr.deleteSelection(), "cut"))
  return true
}

function insertPlain(view: EditorView, text: string): true {
  const { from, to } = view.state.selection

  view.dispatch(
    markAsClipboardEdit(view.state.tr.insertText(text, from, to), "paste").scrollIntoView(),
  )
  return true
}

function hasNestedAncestor(view: EditorView): boolean {
  const { $from } = view.state.selection

  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if (NESTED.has($from.node(depth).type.name)) return true
  }

  return false
}

function padChips(view: EditorView, text: string): string {
  const segments = splitPromptSegments(text)
  const doc = view.state.doc
  let padded = text

  if (segments.at(-1)?.type !== "text" && segments.length > 0) padded += " "

  if (segments[0] && segments[0].type !== "text") {
    const offset = markdownOffsetAt(doc, view.state.selection.from)
    const before = serializeEditorDoc(doc).value[offset - 1]

    if (offset > 0 && before !== undefined && !/\s/.test(before)) padded = ` ${padded}`
  }

  return padded
}

function insertParsed(editor: Editor, view: EditorView, text: string): void {
  const blocks = buildTiptapContent(text, { blocks: !hasNestedAncestor(view) })
  const single = blocks.length === 1 && blocks[0]?.["type"] === "paragraph"
  const content = (single ? (blocks[0]?.["content"] ?? []) : blocks) as JSONContent[]

  if (content.length === 0) return
  editor
    .chain()
    .command(({ tr }) => {
      markAsClipboardEdit(tr, "paste")
      return true
    })
    .command(collapseShownMarkdownSource)
    .insertContent(content)
    .command(({ tr }) => {
      const { selection } = tr

      if (!(selection instanceof NodeSelection) || !selection.node.isBlock) return true

      if (!tr.doc.resolve(selection.to).nodeAfter?.isTextblock) {
        tr.insert(selection.to, tr.doc.type.schema.nodes["paragraph"]!.create())
      }

      tr.setSelection(TextSelection.create(tr.doc, selection.to + 1))
      return true
    })
    .scrollIntoView()
    .run()
}

export function insertMarkdownAtEnd(editor: Editor, text: string): void {
  const { view } = editor

  view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)))
  insertParsed(editor, view, padChips(view, text))
  view.focus()
}

export function insertMarkdownAtCaret(editor: Editor, text: string): void {
  const { view } = editor

  insertParsed(editor, view, padChips(view, text))
  view.focus()
}

export function pasteMarkdown(editor: Editor, view: EditorView, data: DataTransfer): boolean {
  const composerText = data.getData(COMPOSER_CLIPBOARD_MIME)
  const text = (composerText || data.getData("text/plain")).replace(/\r\n?/g, "\n")

  if (!text) return false
  const { $from } = view.state.selection

  if ($from.parent.type.spec.code === true) return insertPlain(view, text)
  const sourceType = view.state.schema.marks[MARKDOWN_SOURCE_MARK]
  const tokens = splitPromptSegments(text).some((segment) => segment.type !== "text")

  if (sourceType?.isInSet($from.marks()) && !text.includes("\n") && !tokens) {
    return insertPlain(view, text)
  }

  insertParsed(editor, view, padChips(view, text))
  return true
}
