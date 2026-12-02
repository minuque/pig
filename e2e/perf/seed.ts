import { SessionManager } from "@earendil-works/pi-coding-agent"
import { writeFileSync } from "node:fs"

import { appendLongTurn } from "./long-session.js"

const SHORT_SESSION_ID = "bench-short"
const LONG_SESSION_ID = "bench-long"
export const SHORT_SESSION_NAME = "短会话"
export const LONG_SESSION_NAME = "长会话"
const SHORT_TURNS = 2
const LONG_TURNS = 25
const LIST_SESSION_COUNT = 40
const SESSIONS = {
  [SHORT_SESSION_NAME]: { id: SHORT_SESSION_ID, turns: SHORT_TURNS },
  [LONG_SESSION_NAME]: { id: LONG_SESSION_ID, turns: LONG_TURNS },
} as const

export type BenchSessionName = keyof typeof SESSIONS

export function sessionIdOf(name: BenchSessionName): string {
  return SESSIONS[name].id
}

export function sessionTurns(name: BenchSessionName): number {
  return SESSIONS[name].turns
}

type AppendMessage = Parameters<SessionManager["appendMessage"]>[0]

type AssistantMessage = Extract<AppendMessage, { role: "assistant" }>

type AssistantContent = AssistantMessage["content"]

function assistantMessage(
  content: AssistantContent,
  timestamp: number,
  stopReason: AssistantMessage["stopReason"] = "stop",
): AssistantMessage {
  return {
    role: "assistant",
    content,
    api: "openai-completions",
    provider: "test-provider",
    model: "test-model",
    usage: {
      input: 1,
      output: 1,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason,
    timestamp,
  }
}

function seedListSessions(sessionDir: string, cwd: string) {
  for (let index = 0; index < LIST_SESSION_COUNT; index += 1) {
    const n = index + 1
    seedConversation(
      sessionDir,
      cwd,
      `bench-list-${String(n).padStart(2, "0")}`,
      `列表会话 ${n}`,
      0,
      "",
    )
  }
}

export function seedBenchSessions(sessionDir: string, cwd: string) {
  seedListSessions(sessionDir, cwd)
  seedConversation(sessionDir, cwd, SHORT_SESSION_ID, SHORT_SESSION_NAME, SHORT_TURNS, "已记录。")
  seedConversation(sessionDir, cwd, LONG_SESSION_ID, LONG_SESSION_NAME, LONG_TURNS, "", true)
}

export function sessionPrompt(name: string, turn = 1): string {
  return `${name} 提问 ${turn}`
}

function seedConversation(
  sessionDir: string,
  cwd: string,
  id: string,
  name: string,
  turns: number,
  reply: string,
  agent = false,
) {
  const manager = SessionManager.create(cwd, sessionDir, { id })
  manager.appendSessionInfo(name)

  if (turns === 0) {
    const file = manager.getSessionFile()

    if (!file) throw new Error("空会话种子缺少文件路径")
    // 外部：SDK 延迟到首条助手消息才落盘，空历史夹具要显式写入
    writeFileSync(
      file,
      [manager.getHeader(), ...manager.getEntries()]
        .map((entry) => JSON.stringify(entry))
        .join("\n") + "\n",
    )
  }

  const started = Date.now() - turns * 120_000

  for (let index = 0; index < turns; index += 1) {
    const timestamp = started + index * 120_000
    manager.appendMessage({
      role: "user",
      content: sessionPrompt(name, index + 1),
      timestamp,
    })

    if (agent) appendLongTurn(manager, index, timestamp, assistantMessage)
    else
      manager.appendMessage(assistantMessage([{ type: "text", text: reply }], timestamp + 30_000))
  }
}
