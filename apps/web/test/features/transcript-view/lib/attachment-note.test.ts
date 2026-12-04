import { describe, expect, it } from "vitest"
import {
  splitAttachmentNames,
  splitAttachmentNotes,
} from "@features/transcript-view/lib/attachment-note.js"

describe("外部客户端写进正文的附件说明显示成附件 chip", () => {
  it("说明拆成附件，前面的正文接一个空格", () => {
    const path = String.raw`C:\Users\me\.t3\attachments\a1.png`

    expect(
      splitAttachmentNotes(`修复这个缩进问题\n\n[Attached image "image.png" is saved at: ${path}]`),
    ).toEqual([
      { kind: "text", text: "修复这个缩进问题 " },
      { kind: "attachment", name: "image.png", path },
    ])
  })

  it("带文本抽取路径的文件说明也识别，路径不含抽取部分", () => {
    expect(
      splitAttachmentNotes(
        '[Attached file "spec.pdf" is saved at: /tmp/a.pdf (text extracted to: /tmp/a.txt)]',
      ),
    ).toEqual([{ kind: "attachment", name: "spec.pdf", path: "/tmp/a.pdf" }])
  })

  it("找不到保存路径的说明保持原文", () => {
    const text = `[Attached image "x.png" is unavailable: could not resolve a saved path for attachment 'a'.]`

    expect(splitAttachmentNotes(text)).toEqual([{ kind: "text", text }])
  })
})

describe("正文里的附件名显示成附件 chip", () => {
  it("同名附件各占一处，按正文顺序拆分", () => {
    expect(
      splitAttachmentNames("1. image.png 2. image.png", [
        { name: "image.png" },
        { name: "image.png", path: "/a/image.png" },
      ]),
    ).toEqual([
      { kind: "text", text: "1. " },
      { kind: "attachment", name: "image.png" },
      { kind: "text", text: " 2. " },
      { kind: "attachment", name: "image.png", path: "/a/image.png" },
    ])
  })

  it("正文里没有的附件名不生成 chip", () => {
    expect(splitAttachmentNames("看图", [{ name: "image.png" }])).toEqual([
      { kind: "text", text: "看图" },
    ])
  })
})
