import { describe, expect, it } from "vitest"
import {
  attachmentToken,
  attachmentTokenIds,
  attachmentTokensAsNames,
  splitPromptSegments,
  withoutAttachmentToken,
} from "@features/composer/lib/editor/chip-tokens.js"

const prompt = `对比 ${attachmentToken("a1", "tsconfig.json")} 和 ${attachmentToken("b2", "shot.png")} 的差异`

describe("正文里的附件引用", () => {
  it("草稿里能还原成附件 chip", () => {
    const chips = splitPromptSegments(prompt).filter((segment) => segment.type === "attachment")

    expect(chips).toEqual([
      expect.objectContaining({ id: "a1", name: "tsconfig.json" }),
      expect.objectContaining({ id: "b2", name: "shot.png" }),
    ])
    expect(attachmentTokenIds(prompt)).toEqual(new Set(["a1", "b2"]))
  })

  it("发给模型时只留文件名，与附件列表对应", () => {
    expect(attachmentTokensAsNames(prompt)).toBe("对比 tsconfig.json 和 shot.png 的差异")
  })

  it("移除附件时连同正文里的引用一起删掉", () => {
    expect(attachmentTokensAsNames(withoutAttachmentToken(prompt, "b2"))).toBe(
      "对比 tsconfig.json 和 的差异",
    )
  })
})
