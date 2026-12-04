import { describe, expect, it } from "vitest"
import { getSchema, type Editor } from "@tiptap/core"
import { EditorState, TextSelection, type Transaction } from "@tiptap/pm/state"
import { handlePromptPaste } from "@features/composer/lib/editor/clipboard.js"
import { buildDocJson } from "@features/composer/lib/editor/doc-parse.js"
import { serializeEditorDoc } from "@features/composer/lib/editor/doc-serialize.js"
import { createComposerExtensions } from "@features/composer/lib/editor/extensions.js"

const schema = getSchema(createComposerExtensions())

function editorAt(raw: string, caret: string) {
  const doc = schema.nodeFromJSON(buildDocJson(raw))
  let pos = -1

  doc.descendants((node, at) => {
    if (pos < 0 && node.isText && node.text?.includes(caret)) pos = at + node.text.indexOf(caret)
  })
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, pos) })
  const view = {
    get state() {
      return state
    },
    dispatch: (tr: Transaction) => {
      state = state.apply(tr)
    },
  }
  const editor = { view } as unknown as Editor

  return { editor, text: () => serializeEditorDoc(state.doc).value }
}

function paste(text: string) {
  const clipboardData = {
    getData: (type: string) => (type === "text/plain" ? text : ""),
  } as DataTransfer
  return { clipboardData, preventDefault: () => {} } as ClipboardEvent
}

function run(editor: Editor, event: ClipboardEvent, files: File[] = []) {
  const received: File[] = []
  const handled = handlePromptPaste(
    editor,
    event,
    false,
    (picked) => received.push(...picked),
    () => files,
  )
  return { handled, received }
}

describe("输入卡粘贴", () => {
  it("剪贴板里有文件时作为附件收下", () => {
    const { editor } = editorAt("你好", "你好")
    const shot = new File(["x"], "shot.png", { type: "image/png" })

    expect(run(editor, paste(""), [shot])).toEqual({ handled: true, received: [shot] })
  })

  it("超过 300 行的长文本转成文本附件，不进正文", async () => {
    const { editor, text } = editorAt("你好", "你好")
    const long = Array.from({ length: 301 }, (_, i) => `行 ${i}`).join("\n")
    const { handled, received } = run(editor, paste(long))

    expect(handled).toBe(true)
    expect(received).toHaveLength(1)
    expect(received[0]?.type).toBe("text/plain")
    expect(await received[0]?.text()).toBe(long)
    expect(text()).toBe("你好")
  })

  it("粘贴进代码块时按原文插入，不解析 Markdown", () => {
    const { editor, text } = editorAt("```ts\nconst a = 1\n```", "const")

    expect(run(editor, paste("**b** @x.ts\n")).handled).toBe(true)
    expect(text()).toBe("```ts\n**b** @x.ts\nconst a = 1\n```")
  })
})
