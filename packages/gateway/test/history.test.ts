import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { SessionManager } from "@earendil-works/pi-coding-agent"
import type { ToolTranscriptItem, TranscriptItem } from "@pig/protocol"
import { afterEach, describe, expect, it } from "vitest"

import Gateway from "../src/index.js"

let gateway: Gateway | undefined
let root: string | undefined

afterEach(async () => {
  await gateway?.stop()
  gateway = undefined

  if (root) await rm(root, { recursive: true, force: true, maxRetries: 5 })
  root = undefined
})

const usage = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
}
const BIG_OUTPUT = "x".repeat(200_000)

function seedLongSession(sessionDir: string, cwd: string) {
  const manager = SessionManager.create(cwd, sessionDir, { id: "long" })

  for (let turn = 0; turn < 10; turn += 1) {
    const at = 1_000_000 + turn * 10_000
    manager.appendMessage({ role: "user", content: `第 ${turn} 问`, timestamp: at })
    manager.appendMessage({
      role: "assistant",
      content: [{ type: "toolCall", id: `call-${turn}`, name: "bash", arguments: { cmd: "ls" } }],
      api: "test",
      provider: "test",
      model: "m",
      usage,
      stopReason: "toolUse",
      timestamp: at + 1,
    } as never)
    manager.appendMessage({
      role: "toolResult",
      toolCallId: `call-${turn}`,
      toolName: "bash",
      content: [{ type: "text", text: BIG_OUTPUT }],
      isError: false,
      timestamp: at + 2,
    } as never)
  }
}

describe("打开长会话：历史一次给全，大块工具输出按需取", () => {
  it("一次拿到全部十轮，工具输出只给摘要，按 id 取回原文", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-history-"))
    const sessionDir = join(root, "sessions")
    seedLongSession(sessionDir, join(root, "work"))
    gateway = new Gateway({ sessionDir, cwd: root })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const headers = { authorization: gateway.authorizationHeader() }
    const page = (await (
      await fetch(`${base}/api/v1/platform/transcript?sessionId=long`, { headers })
    ).json()) as { items: TranscriptItem[]; hasMore: boolean }

    expect(page.hasMore).toBe(false)
    expect(page.items.filter((item) => item.role === "user")).toHaveLength(10)

    const tool = page.items.find((item) => item.role === "tool")
    const text = tool?.content.find((part) => part.type === "text")
    expect(tool && "truncated" in tool && tool.truncated).toBe(true)
    expect(text && "text" in text ? text.text.length : 0).toBeLessThan(BIG_OUTPUT.length)

    const full = (await (
      await fetch(`${base}/api/v1/platform/transcript/item?sessionId=long&id=${tool?.id}`, {
        headers,
      })
    ).json()) as { item: ToolTranscriptItem }
    const fullText = full.item.content.find((part) => part.type === "text")
    expect(fullText && "text" in fullText ? fullText.text : "").toBe(BIG_OUTPUT)
  })

  it("导出 JSONL 是会话头加当前分支，作为附件下载", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-history-export-"))
    const sessionDir = join(root, "sessions")
    seedLongSession(sessionDir, join(root, "work"))
    gateway = new Gateway({ sessionDir, cwd: root })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const headers = { authorization: gateway.authorizationHeader() }
    const res = await fetch(`${base}/api/v1/platform/sessions/long/export?format=jsonl`, {
      headers,
    })
    const lines = (await res.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line))

    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="pig-session-long.jsonl"',
    )
    expect(lines[0]).toMatchObject({ type: "session", id: "long" })
    expect(lines.filter((line) => line.message?.role === "user")).toHaveLength(10)
    expect(
      (await fetch(`${base}/api/v1/platform/sessions/nope/export?format=jsonl`, { headers }))
        .status,
    ).toBe(404)
  })

  it("导出 HTML 返回完整网页附件且不修改原会话文件", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-history-export-html-"))
    const sessionDir = join(root, "sessions")
    seedLongSession(sessionDir, join(root, "work"))
    const [file] = await readdir(sessionDir)
    const sessionPath = join(sessionDir, file!)
    const before = await readFile(sessionPath, "utf8")

    gateway = new Gateway({ sessionDir, cwd: root })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const headers = { authorization: gateway.authorizationHeader() }
    const res = await fetch(`${base}/api/v1/platform/sessions/long/export?format=html`, {
      headers,
    })
    const html = await res.text()

    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toContain("text/html")
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="pig-session-long.html"',
    )
    expect(html.toLowerCase()).toContain("<!doctype html>")
    expect(await readFile(sessionPath, "utf8")).toBe(before)
  })

  it("大图经 /api/v1/platform/transcript/image 按需返回原始二进制与缓存头", async () => {
    root = await mkdtemp(join(tmpdir(), "pig-history-img-"))
    const sessionDir = join(root, "sessions")
    const work = join(root, "work")
    const manager = SessionManager.create(work, sessionDir, { id: "shot" })
    const raw = Buffer.alloc(2_400, 0x42)

    manager.appendMessage({
      role: "user",
      content: [{ type: "image", data: raw.toString("base64"), mimeType: "image/png" }],
      timestamp: 1,
    })

    gateway = new Gateway({ sessionDir, cwd: work })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const headers = { authorization: gateway.authorizationHeader() }
    const page = (await (
      await fetch(`${base}/api/v1/platform/transcript?sessionId=shot`, { headers })
    ).json()) as { items: TranscriptItem[] }
    const part = page.items[0]?.role === "user" ? page.items[0].content[0] : undefined
    const imageUrl = part?.type === "image" ? part.data : ""

    expect(imageUrl).toContain("/api/v1/platform/transcript/image?")
    const res = await fetch(`${base}${imageUrl}`, { headers })
    expect(res.status).toBe(200)
    expect(res.headers.get("content-type")).toBe("image/png")
    expect(res.headers.get("cache-control")).toContain("immutable")
    expect(Buffer.from(await res.arrayBuffer())).toEqual(raw)
    expect(
      (await fetch(`${base}${imageUrl}&extra=1`.replace("index=0", "index=9"), { headers })).status,
    ).toBe(404)
  })
})
