import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { SessionManager } from "@earendil-works/pi-coding-agent"
import type { TranscriptItem } from "@pig/protocol"
import { afterEach, describe, expect, it } from "vitest"
import { TranscriptReader } from "../src/pi/transcript-reader.js"

const user = (id: string, text: string): TranscriptItem => ({
  id,
  role: "user",
  content: [{ type: "text", text }],
  timestamp: 1,
})
let root: string | undefined

afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true, maxRetries: 5 })
  root = undefined
})

describe("历史接口：after 对得上只回尾巴", () => {
  const items = [user("u1", "一"), user("u2", "二"), user("u3", "三")]
  const reader = new TranscriptReader({
    live: () => ({
      historyTranscript: () => ({ items, timings: [] }),
      getPhase: () => "idle",
      releaseIfAppended: async () => false,
    }),
    findPath: async () => undefined,
  })

  it("活会话：第 n 条 id 对上回第 n 条之后的条目", async () => {
    expect(await reader.page("s", { after: "2:u2" })).toMatchObject({ append: [items[2]] })
    expect(await reader.page("s", { after: "3:u3" })).toMatchObject({ append: [] })
  })

  it("前缀对不上或不带 after：回全文", async () => {
    for (const after of [undefined, "2:u1", "4:u3", "0:", "x:u1", "u1"]) {
      const page = await reader.page("s", { after })
      expect(page, String(after)).toMatchObject({ items })
      expect(page).not.toHaveProperty("append")
    }
  })

  it("磁盘会话：known 没变回 unchanged，文件变了回尾巴与新版本", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-reader-"))
    const manager = SessionManager.create(join(root, "work"), join(root, "sessions"), { id: "d" })
    manager.appendModelChange("test", "test-model")
    manager.appendMessage({ role: "user", content: "一", timestamp: 1 })
    const path = manager.getSessionFile() as string
    const disk = new TranscriptReader({ live: () => undefined, findPath: async () => path })
    const first = await disk.page("d")

    if (!("items" in first)) throw new Error("expected a full page")
    const after = `${first.items.length}:${first.items.at(-1)?.id}`
    expect(await disk.page("d", { known: first.version, after })).toEqual({ unchanged: true })

    SessionManager.open(path).appendMessage({ role: "user", content: "二", timestamp: 2 })
    const next = await disk.page("d", { known: first.version, after })

    if (!("append" in next)) throw new Error("expected an append page")
    expect(next.append).toMatchObject([{ role: "user", content: [{ type: "text", text: "二" }] }])
    expect(next.append).toHaveLength(1)
    expect(next.version).not.toBe(first.version)
  })

  it("历史分页去重工具入参并将大图替换为按需 HTTP 地址，取单图返回原始字节", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-reader-img-"))
    const manager = SessionManager.create(join(root, "work"), join(root, "sessions"), {
      id: "img",
    })
    const bigBytes = Buffer.alloc(2_400, 0xab)
    const bigBase64 = bigBytes.toString("base64")
    const jpegBytes = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(2_400, 0xab),
    ])
    const jpegBase64 = jpegBytes.toString("base64")

    expect(jpegBase64.startsWith("/9j/")).toBe(true)

    manager.appendMessage({
      role: "user",
      content: [
        { type: "text", text: "看图" },
        { type: "image", data: bigBase64, mimeType: "image/png" },
      ],
      timestamp: 1,
    })
    manager.appendMessage({
      role: "assistant",
      content: [{ type: "toolCall", id: "call-1", name: "edit", arguments: { path: "a.ts" } }],
      api: "test",
      provider: "test",
      model: "m",
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
      stopReason: "toolUse",
      timestamp: 2,
    } as never)
    manager.appendMessage({
      role: "toolResult",
      toolCallId: "call-1",
      toolName: "edit",
      content: [{ type: "image", data: jpegBase64, mimeType: "image/jpeg" }],
      isError: false,
      timestamp: 3,
    } as never)

    const path = manager.getSessionFile() as string
    const reader = new TranscriptReader({ live: () => undefined, findPath: async () => path })
    const page = await reader.page("img")

    if (!("items" in page)) throw new Error("expected a full page")
    const userItem = page.items[0]
    const toolItem = page.items[2]
    const imgUrl =
      userItem?.role === "user" && userItem.content[1]?.type === "image"
        ? userItem.content[1].data
        : ""
    const toolImgUrl =
      toolItem?.role === "tool" && toolItem.content[0]?.type === "image"
        ? toolItem.content[0].data
        : ""

    expect(imgUrl).toBe(
      `/api/v1/platform/transcript/image?sessionId=img&itemId=${encodeURIComponent(userItem!.id)}&index=1`,
    )
    expect(toolImgUrl).toBe("/api/v1/platform/transcript/image?sessionId=img&itemId=call-1&index=0")
    expect(toolItem?.role === "tool" ? toolItem.input : undefined).toEqual({})

    const fullTool = await reader.item("img", "call-1")
    expect(fullTool?.role === "tool" ? fullTool.input : undefined).toEqual({ path: "a.ts" })
    expect(
      fullTool?.role === "tool" && fullTool.content[0]?.type === "image"
        ? fullTool.content[0].data
        : "",
    ).toContain("/api/v1/platform/transcript/image?")

    const decoded = await reader.image("img", userItem!.id, 1)
    expect(decoded?.mimeType).toBe("image/png")
    expect(decoded?.buffer).toEqual(bigBytes)

    const decodedJpeg = await reader.image("img", "call-1", 0)
    expect(decodedJpeg?.mimeType).toBe("image/jpeg")
    expect(decodedJpeg?.buffer).toEqual(jpegBytes)
  })
})
