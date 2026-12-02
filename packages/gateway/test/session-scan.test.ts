import { describe, expect, it } from "vitest"
import { indexSessionText } from "../src/pi/session-scan.js"

const header = { type: "session", id: "s1", cwd: "/w", timestamp: "2026-01-01T00:00:00.000Z" }
const user = (id: string, parentId: string | null) => ({
  type: "message",
  id,
  parentId,
  message: { role: "user", content: "hi" },
})
const ask = (id: string, parentId: string) => ({
  type: "message",
  id,
  parentId,
  message: {
    role: "assistant",
    content: [
      { type: "text", text: "先确认一下" },
      { type: "toolCall", id: "call-1", name: "ask_user_question", arguments: {} },
    ],
    stopReason: "toolUse",
  },
})
const askResult = (id: string, parentId: string) => ({
  type: "message",
  id,
  parentId,
  message: { role: "toolResult", toolCallId: "call-1", toolName: "ask_user_question" },
})

function index(entries: object[]) {
  const text = [header, ...entries].map((entry) => JSON.stringify(entry)).join("\n")
  return indexSessionText("/w/s1.jsonl", text, new Date(0))
}

describe("indexSessionText", () => {
  it("最后停在未回答的提问上时标记待回答", () => {
    expect(index([user("u1", null), ask("a1", "u1"), askResult("r1", "a1")])?.awaitingAnswer).toBe(
      true,
    )
  })

  it("提问在工具内已经答过，即使助手随后中止也不算待回答", () => {
    const answered = {
      ...askResult("r1", "a1"),
      message: {
        ...askResult("r1", "a1").message,
        details: { answers: [{ questionIndex: 0, answer: "main" }], cancelled: false },
      },
    }
    const aborted = {
      type: "message",
      id: "a2",
      parentId: "r1",
      message: { role: "assistant", content: [], stopReason: "aborted" },
    }

    expect(index([user("u1", null), ask("a1", "u1"), answered, aborted])?.awaitingAnswer).toBe(
      undefined,
    )
  })

  it("提问之后用户已经回话就不再待回答", () => {
    expect(
      index([user("u1", null), ask("a1", "u1"), askResult("r1", "a1"), user("u2", "r1")])
        ?.awaitingAnswer,
    ).toBeUndefined()
  })
})
