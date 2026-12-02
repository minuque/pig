import type { SessionManager } from "@earendil-works/pi-coding-agent"

type AppendMessage = Parameters<SessionManager["appendMessage"]>[0]

type AssistantMessage = Extract<AppendMessage, { role: "assistant" }>

type AssistantContent = AssistantMessage["content"]

type Knots = readonly (readonly [number, number])[]

const TOOL_OUTPUT_CHARS: Knots = [
  [0, 40],
  [0.5, 600],
  [0.9, 4400],
  [0.99, 21000],
  [1, 51000],
]
const STEP_TEXT_CHARS: Knots = [
  [0, 20],
  [0.5, 70],
  [0.9, 400],
  [1, 900],
]
const FINAL_TEXT_CHARS: Knots = [
  [0, 60],
  [0.5, 400],
  [0.9, 1500],
  [1, 3100],
]
const THINKING_CHARS: Knots = [
  [0, 80],
  [0.5, 600],
  [0.9, 1500],
  [1, 3000],
]
const TOOL_MIX = [
  ["bash", 50],
  ["read", 22],
  ["edit", 10],
  ["grep", 8],
  ["write", 4],
  ["find", 3],
  ["ls", 3],
] as const
const STEPS_PER_TURN = [8, 24] as const
const THINKING_RATE = 0.7
const STEP_TEXT_RATE = 0.4
const RICH_REPLY_EVERY = 5

const CODE_LINES = [
  "export function resolveSession(id: string): Session | undefined {",
  "  const entry = cache.get(id)",
  "  if (!entry) return undefined",
  "  return { ...entry, updatedAt: Date.now() }",
  "}",
  "const rows = transcript.filter((row) => row.kind !== 'hidden')",
  "await gateway.send({ type: 'turn', sessionId, text })",
  "import { computed, ref, watch } from 'vue'",
]
const LOG_LINES = [
  "✓ apps/web/test/features/transcript-view/rows.test.ts (12 tests) 48ms",
  "src/main/index.ts:212:5 - warning: unused variable 'frame'",
  " M apps/web/src/features/session-workbench/index.vue",
  "> pig@0.1.7 check:touched G:\\AICode\\pig",
  "Compiled successfully in 2.41s, 318 modules transformed.",
  "error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.",
]
const PROSE =
  "这一轮先确认数据从网关到渲染层的路径，再决定改哪一层。现有实现把状态放在组件里，切会话时会被重建，所以需要上移到会话状态层。"

function mulberry32(seed: number): () => number {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function sample(knots: Knots, u: number): number {
  for (let index = 1; index < knots.length; index += 1) {
    const [q1, v1] = knots[index]!
    const [q0, v0] = knots[index - 1]!

    if (u <= q1)
      return Math.round(Math.exp(Math.log(v0) + ((u - q0) / (q1 - q0)) * Math.log(v1 / v0)))
  }

  return knots[knots.length - 1]![1]
}

function fill(lines: readonly string[], chars: number, offset: number): string {
  const out: string[] = []
  let length = 0

  for (let index = offset; length < chars; index += 1) {
    const line = lines[index % lines.length]!
    out.push(line)
    length += line.length + 1
  }

  return out.join("\n")
}

function prose(chars: number): string {
  return PROSE.repeat(Math.ceil(chars / PROSE.length)).slice(0, chars)
}

function richReply(chars: number, offset: number): string {
  return `## 改动结果

| 文件 | 改动 |
| --- | --- |
| \`session-state.ts\` | 状态上移 |
| \`TranscriptBody.vue\` | 改读共享状态 |

\`\`\`typescript
${fill(CODE_LINES, 400, offset)}
\`\`\`

${prose(Math.max(60, chars - 600))}`
}

function pickTool(u: number): string {
  const total = TOOL_MIX.reduce((sum, [, weight]) => sum + weight, 0)
  let acc = 0

  for (const [name, weight] of TOOL_MIX) {
    acc += weight / total

    if (u <= acc) return name
  }

  return "bash"
}

function toolCall(name: string, step: number, output: number) {
  const path = `apps/web/src/features/module-${step % 17}/index.ts`

  if (name === "read") return { args: { path }, output: fill(CODE_LINES, output, step) }

  if (name === "edit")
    return {
      args: {
        path,
        oldText: fill(CODE_LINES, 240, step),
        newText: fill(CODE_LINES, 280, step + 1),
      },
      output: `Successfully replaced text in ${path}.`,
    }

  if (name === "write")
    return { args: { path, content: fill(CODE_LINES, output, step) }, output: `Wrote ${path}` }

  if (name === "grep" || name === "find" || name === "ls")
    return {
      args: { pattern: "resolveSession", path: "apps" },
      output: fill(LOG_LINES, output, step),
    }
  return { args: { command: "pnpm check:touched" }, output: fill(LOG_LINES, output, step) }
}

export function appendLongTurn(
  manager: SessionManager,
  turn: number,
  timestamp: number,
  assistant: (
    content: AssistantContent,
    at: number,
    stop?: AssistantMessage["stopReason"],
  ) => AssistantMessage,
) {
  const random = mulberry32(turn + 1)
  const steps =
    STEPS_PER_TURN[0] + Math.floor(random() * (STEPS_PER_TURN[1] - STEPS_PER_TURN[0] + 1))
  let at = timestamp

  for (let step = 0; step < steps; step += 1) {
    const id = `tool-${turn}-${step}`
    const name = pickTool(random())
    const call = toolCall(name, turn * 31 + step, sample(TOOL_OUTPUT_CHARS, random()))
    const content: AssistantContent = []

    if (random() < THINKING_RATE)
      content.push({ type: "thinking", thinking: prose(sample(THINKING_CHARS, random())) })

    if (random() < STEP_TEXT_RATE)
      content.push({ type: "text", text: prose(sample(STEP_TEXT_CHARS, random())) })
    content.push({ type: "toolCall", id, name, arguments: call.args })
    at += 4_000
    manager.appendMessage(assistant(content, at, "toolUse"))
    manager.appendMessage({
      role: "toolResult",
      toolCallId: id,
      toolName: name,
      content: [{ type: "text", text: call.output }],
      isError: false,
      timestamp: at + 1_000,
    })
  }

  const chars = sample(FINAL_TEXT_CHARS, random())
  const text =
    turn % RICH_REPLY_EVERY === RICH_REPLY_EVERY - 1
      ? richReply(Math.max(chars, 1200), turn)
      : prose(chars)
  manager.appendMessage(assistant([{ type: "text", text }], at + 3_000))
}
