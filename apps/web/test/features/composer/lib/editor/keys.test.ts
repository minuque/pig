import { describe, expect, it } from "vitest"
import { getSchema, type Editor } from "@tiptap/core"
import { EditorState, TextSelection } from "@tiptap/pm/state"
import { buildDocJson } from "@features/composer/lib/editor/doc-parse.js"
import { serializeEditorDoc } from "@features/composer/lib/editor/doc-serialize.js"
import { createComposerExtensions } from "@features/composer/lib/editor/extensions.js"
import { handleEnter, handleTab } from "@features/composer/lib/editor/keys.js"

const schema = getSchema(createComposerExtensions())

function editorAt(raw: string, caret: string, after = false) {
  const doc = schema.nodeFromJSON(buildDocJson(raw))
  let pos = -1

  doc.descendants((node, at) => {
    if (pos < 0 && node.isText && node.text?.includes(caret))
      pos = at + node.text.indexOf(caret) + (after ? caret.length : 0)
  })
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, pos) })
  const view = {
    get state() {
      return state
    },
    dispatch: (tr: Parameters<EditorState["apply"]>[0]) => {
      state = state.apply(tr)
    },
  }
  const editor = {
    get state() {
      return state
    },
    view,
  } as unknown as Editor

  return { editor, text: () => serializeEditorDoc(state.doc).value }
}

function key(name: string, shiftKey = false) {
  return {
    key: name,
    shiftKey,
    altKey: false,
    metaKey: false,
    ctrlKey: false,
    isComposing: false,
    preventDefault: () => {},
  } as KeyboardEvent
}

describe("输入卡按键", () => {
  it("代码块里 Tab 缩进、Shift+Tab 回退", () => {
    const { editor, text } = editorAt("```ts\nconst a = 1\n```", "const")

    expect(handleTab(editor, key("Tab"))).toBe(true)
    expect(text()).toBe("```ts\n  const a = 1\n```")
    expect(handleTab(editor, key("Tab", true))).toBe(true)
    expect(text()).toBe("```ts\nconst a = 1\n```")
  })

  it("代码块里回车换行并沿用本行缩进", () => {
    const { editor, text } = editorAt("```ts\n  const a = 1\n```", "= 1", true)

    expect(handleEnter(editor, key("Enter"))).toBe(true)
    expect(text()).toBe("```ts\n  const a = 1\n  \n```")
  })
})
