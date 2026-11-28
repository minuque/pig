import { describe, expect, it } from "vitest"
import type { TranscriptItem } from "@/types/common-type.js"
import {
  isVisibleTranscriptItem,
  transcriptImageSrc,
} from "@features/transcript-view/lib/transcript-format.js"

function item(partial: Partial<TranscriptItem> & { role: TranscriptItem["role"] }): TranscriptItem {
  return {
    id: "e1",
    timestamp: 0,
    content: [],
    ...partial,
  } as TranscriptItem
}

describe("isVisibleTranscriptItem", () => {
  it("用户有字、助手有正文才占行", () => {
    expect(
      isVisibleTranscriptItem(item({ role: "user", content: [{ type: "text", text: "问" }] })),
    ).toBe(true)
    expect(isVisibleTranscriptItem(item({ role: "user", content: [] }))).toBe(false)
    expect(
      isVisibleTranscriptItem(
        item({
          role: "assistant",
          status: "complete",
          content: [{ type: "thinking", thinking: "hmm" }],
        }),
      ),
    ).toBe(false)
    expect(
      isVisibleTranscriptItem(
        item({
          role: "assistant",
          status: "complete",
          content: [{ type: "text", text: "答" }],
        }),
      ),
    ).toBe(true)
  })
})

describe("transcriptImageSrc", () => {
  it("直通外链 URL 与 data URL，仅给原始 base64 补齐前缀", () => {
    expect(
      transcriptImageSrc(
        "/api/v1/platform/transcript/image?sessionId=s&itemId=i&index=0",
        "image/png",
      ),
    ).toBe("/api/v1/platform/transcript/image?sessionId=s&itemId=i&index=0")
    expect(transcriptImageSrc("https://example.com/a.png", "image/png")).toBe(
      "https://example.com/a.png",
    )
    expect(transcriptImageSrc("data:image/webp;base64,AAA", "image/png")).toBe(
      "data:image/webp;base64,AAA",
    )
    expect(transcriptImageSrc("AAA", "image/png")).toBe("data:image/png;base64,AAA")
    expect(transcriptImageSrc("/9j/4AAQSkZJRg==", "image/jpeg")).toBe(
      "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    )
  })
})
