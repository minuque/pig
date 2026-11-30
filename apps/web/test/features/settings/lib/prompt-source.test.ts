import { describe, expect, it } from "vitest"

import {
  deleteTarget,
  isValidPromptName,
  parsePromptDocument,
  promptBody,
  serializePromptDocument,
} from "@features/settings/lib/prompt-source.js"

describe("Prompt 模板名称与正文解析", () => {
  it("校验命令名称格式并去掉 frontmatter 渲染正文", () => {
    expect(isValidPromptName("review")).toBe(true)
    expect(isValidPromptName("code-review-2")).toBe(true)
    expect(isValidPromptName("Bad_Name")).toBe(false)
    expect(promptBody("---\ndescription: test\n---\n\nCheck $1\n")).toBe("Check $1\n")
  })
})

describe("删除目标", () => {
  it("仅删除单个 .md 文件，并按所在目录判断是否位于标准根目录下", () => {
    const roots = [String.raw`C:\agent\prompts`]

    expect(deleteTarget(String.raw`C:\agent\prompts\review.md`, roots)).toEqual({
      path: String.raw`C:\agent\prompts\review.md`,
      standard: true,
    })
    expect(deleteTarget("D:/custom/review.md", roots)).toEqual({
      path: "D:/custom/review.md",
      standard: false,
    })
  })
})

describe("Prompt 模板结构化编辑", () => {
  it("解析 description、argument-hint 并保留未知字段，往返序列化一致", () => {
    const doc = parsePromptDocument(
      [
        "---",
        'description: "审查: 代码"',
        'argument-hint: "<file> [focus]"',
        "owner: team",
        "---",
        "",
        "Please review $1",
        "",
      ].join("\n"),
    )

    expect(doc).toEqual({
      hasFrontmatter: true,
      description: "审查: 代码",
      argumentHint: "<file> [focus]",
      extraFields: ["owner: team"],
      body: "Please review $1\n",
    })

    const raw = serializePromptDocument(doc)

    expect(parsePromptDocument(raw)).toEqual(doc)
  })

  it("没有 frontmatter 且未填写元信息时不额外写空 frontmatter", () => {
    const plain = parsePromptDocument("Summarize $ARGUMENTS\n")

    expect(plain.hasFrontmatter).toBe(false)
    expect(serializePromptDocument(plain)).toBe("Summarize $ARGUMENTS\n")
    expect(serializePromptDocument({ ...plain, argumentHint: "<topic>" })).toBe(
      "---\nargument-hint: <topic>\n---\n\nSummarize $ARGUMENTS\n",
    )
    expect(
      parsePromptDocument(serializePromptDocument({ ...plain, argumentHint: "[focus]: fast" }))
        .argumentHint,
    ).toBe("[focus]: fast")
  })
})
