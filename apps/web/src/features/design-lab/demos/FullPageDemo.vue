<template>
  <AppLayout>
    <template #sidebar="{ onNavigate }">
      <SessionNav @navigate="onNavigate()" @settings="settingsOpen = true" />
    </template>

    <WorkbenchPane :session="session" :preset="preset" @center-change="paneCenterX = $event" />
  </AppLayout>

  <SettingsDialog v-model:open="settingsOpen" :archive="nav" :workspaces="nav" />
  <Toaster />

  <NotificationStack />

  <Button variant="secondary" color="neutral" size="s" class="lab-back">
    <template #render="{ props: part }">
      <RouterLink v-slot="{ href, navigate }" to="/design" custom>
        <a v-bind="part" :href="href" @click="navigate">
          <ArrowLeftIcon class="size-icon-sm" />
          Design
        </a>
      </RouterLink>
    </template>
  </Button>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  toValue,
  watchEffect,
  type MaybeRefOrGetter,
} from "vue"
import { onBeforeRouteLeave, RouterLink } from "vue-router"
import { ArrowLeftIcon } from "@components/icons/index.js"
import { Button } from "@pig/ui/button"
import AppLayout from "@components/layout/AppLayout.vue"
import { NotificationStack, pushNotification, resetNotifications } from "@pig/ui/notification"
import { Toaster, dismissToast, setToastAnchorX, toastStatus } from "@pig/ui/toast"
import { provideSharedBuckets } from "@features/composer/hooks/use-session-buckets.js"
import { useComposerQueue } from "@features/composer/hooks/use-composer-queue.js"
import { provideExtensionUi } from "@features/extension-ui/index.js"
import { providePanelHost } from "@features/panel-host/index.js"
import SessionNav from "@features/session-nav/index.vue"
import { navKey, ProjectIcon, workspaceName, type NavContext } from "@features/session-nav/index.js"
import SettingsDialog from "@features/settings/components/SettingsDialog.vue"
import { transcriptModelsKey } from "@features/transcript-view/index.js"
import WorkbenchPane from "@/shell/WorkbenchPane.vue"
import type {
  ModelMetadata,
  SessionMetadata,
  SessionSnapshot,
  TranscriptItem,
  ContextUsageEstimate,
  Task,
  TurnTiming,
} from "@/types/common-type.js"
import type { ComposerPreset, ComposerVendor } from "@features/composer/type.js"
import type { ComposerPresetContext } from "@features/composer/index.js"
import ProjectIconDialog from "@features/session-nav/components/ProjectIconDialog.vue"
import { buildWorkspaceRows } from "@features/settings/index.js"
import { moveSessionId, sidebarSections } from "@features/session-nav/lib/session-list.js"
import type {
  SidebarSection,
  SessionGroup,
  SidebarPlacement,
  SidebarRowFoot,
} from "@features/session-nav/type.js"
import type { SessionContext } from "@features/session/index.js"
import { emptyClientState, projectSessionSnapshot } from "@features/session/lib/session-state.js"
import { projectContextUsage } from "@features/session/lib/context-usage.js"
import type { ExtensionUiDialog } from "@pig/protocol"

const PROSE = `## 改动摘要

把卡片外观收进 \`style/tokens.css\`，**所有类卡片组件**共用一组变量：

- 外环用 \`--border\`，行间分隔用 \`--separator-top\`
- 圆角统一为 \`--radius-card\`
- [x] 设置页已切换
- [ ] DESIGN.md 待同步

> 卡片边框用原生 \`border\` 配 \`background-clip: padding-box\`，行悬停不会叠亮圆角。

\`\`\`ts
const card = { ring: "--border", radius: "--radius-card" }
\`\`\`

| 变量 | 用途 | 默认值 |
| --- | --- | --- |
| \`--border\` | 卡片外环 | 黑 10% |
| \`--border-subtle\` | 行间分隔 | 黑 5% |
| \`--card-surface\` | 卡片底色 | transparent |

\`\`\`mermaid
flowchart LR
  tokens[tokens.css] --> card[Card]
  tokens --> table[Table]
\`\`\`

\`\`\`mermaid
stateDiagram-v2
  classDef inbox fill:#dbeafe,stroke:#93c5fd
  classDef archived fill:#ffe4e6,stroke:#e11d48
  classDef working fill:#fff7ed,stroke:#f97316
  state "收件箱" as inbox
  state "已归档" as archived
  state "工作中" as working
  [*] --> inbox
  inbox --> working: 你发一句话，会话开跑
  working --> inbox: 会话跑完
  inbox --> archived: 你归档
  archived --> inbox: 你取消归档
  class inbox inbox
  class archived archived
  class working working
\`\`\`
`

const NOW = Date.now()
const MIN = 60_000
const PIG = "G:/AICode/pig"
const KUMO = "G:/AICode/kumo"
const SONNET = { provider: "anthropic", id: "claude-sonnet-4-5" }
const GPT = { provider: "openai", id: "gpt-5" }
const ZERO_USAGE = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
}
const PAGE_SESSION_ID = "page-current"

function sessionMeta(id: string, name: string, cwd: string, ago: number): SessionMetadata {
  return { id, sessionName: name, cwd, createdAt: NOW - ago * MIN, updatedAt: NOW - ago * MIN }
}

const PAGE_HISTORY_FAILED_ID = "page-history-failed"
const PAGE_SESSIONS: SessionMetadata[] = [
  sessionMeta(PAGE_SESSION_ID, "布局密度：compact / normal", PIG, 1),
  sessionMeta("page-pinned", "发版清单", PIG, 300),
  sessionMeta("page-pinned-2", "拖拽波纹手感", PIG, 240),
  sessionMeta("page-pinned-3", "设计变量巡检", KUMO, 180),
  sessionMeta("page-running", "侧栏虚拟滚动", PIG, 3),
  sessionMeta("page-unread", "Banner 文案收敛", KUMO, 12),
  sessionMeta("page-error", "gateway 断线重连", PIG, 25),
  sessionMeta("page-plain", "Select 组件对齐", KUMO, 90),
  sessionMeta(PAGE_HISTORY_FAILED_ID, "历史记录读取失败", KUMO, 180),
  sessionMeta("page-settled-1", "toast 关闭按钮", PIG, 1440),
  sessionMeta("page-settled-2", "图标库切换到 lucide", KUMO, 2880),
]
const PAGE_GROUPS: SessionGroup[] = [
  { canonicalPath: PIG, sessions: PAGE_SESSIONS.filter((item) => item.cwd === PIG) },
  { canonicalPath: KUMO, sessions: PAGE_SESSIONS.filter((item) => item.cwd === KUMO) },
]
const PAGE_PINNED = ["page-pinned", "page-pinned-2", "page-pinned-3"]
const RUNNING = new Set([PAGE_SESSION_ID, "page-running"])

function pagePlacement(id: string): SidebarPlacement {
  return { running: RUNNING.has(id), settled: id.startsWith("page-settled") }
}

const PAGE_FOOTS = new Map<string, SidebarRowFoot>([
  [PAGE_SESSION_ID, { state: "running", model: SONNET, messageCount: 18 }],
  ["page-pinned", { state: undefined, model: GPT, messageCount: 42 }],
  ["page-pinned-2", { state: undefined, model: SONNET, messageCount: 11 }],
  ["page-pinned-3", { state: "unread", model: GPT, messageCount: 7 }],
  [
    "page-running",
    {
      state: "running",
      model: SONNET,
      messageCount: 9,
      git: { branch: "feat/sidebar-virtual-scroll", detached: false, worktree: false },
    },
  ],
  ["page-unread", { state: "unread", model: GPT, messageCount: 6 }],
  ["page-error", { state: "error", model: SONNET, messageCount: 14 }],
  [
    "page-plain",
    {
      state: undefined,
      model: SONNET,
      messageCount: 23,
      git: { branch: "review/select-align", detached: false, worktree: true },
      parent: {
        id: "page-unread",
        title: "Banner 文案收敛",
        cwd: KUMO,
        updatedAt: NOW - 12 * MIN,
        model: GPT,
      },
    },
  ],
])
const PAGE_RUNNING_SINCE: Record<string, number> = {
  [PAGE_SESSION_ID]: NOW - 40_000,
  "page-running": NOW - 3 * MIN,
}

function tool(
  id: string,
  toolName: string,
  input: Record<string, string>,
  output: string,
  status: "complete" | "error" | "running" = "complete",
): TranscriptItem {
  const base = {
    id,
    role: "tool" as const,
    toolCallId: id,
    toolName,
    input,
    content: output ? [{ type: "text" as const, text: output }] : [],
    timestamp: NOW - 6 * MIN,
  }

  if (status === "error") return { ...base, status, isError: true }
  return { ...base, status, isError: false }
}

function calls(...items: [string, string, Record<string, string>][]) {
  return items.map(([toolCallId, toolName, input]) => ({
    type: "toolCall" as const,
    toolCallId,
    toolName,
    input,
  }))
}

const PAGE_TRANSCRIPT: TranscriptItem[] = [
  {
    id: "u1",
    role: "user",
    content: [{ type: "text", text: "把界面字号换成 compact / normal 两档布局密度，L 档删掉。" }],
    timestamp: NOW - 9 * MIN,
  },
  {
    id: "a1",
    role: "assistant",
    model: SONNET,
    status: "complete",
    stopReason: "toolUse",
    usage: ZERO_USAGE,
    timestamp: NOW - 8 * MIN,
    content: [
      { type: "thinking", thinking: "先找 uiSize 的数据路径，再看 token 怎么覆盖。" },
      ...calls(
        ["t-read", "read", { path: "packages/ui/src/styles/tokens.css" }],
        ["t-grep", "grep", { pattern: "uiSize", path: "apps/web/src" }],
        ["t-edit", "edit", { path: "packages/ui/src/core/types.ts" }],
        ["t-bash", "bash", { command: "pnpm check:touched" }],
        ["t-mcp", "browser_screenshot", { url: "localhost:5555/design" }],
      ),
    ],
  },
  tool("t-read", "read", { path: "packages/ui/src/styles/tokens.css" }, "--control-sm: 28px;"),
  tool("t-grep", "grep", { pattern: "uiSize" }, "preferences.ts:25\nAppearancePane.vue:64"),
  tool("t-edit", "edit", { path: "packages/ui/src/core/types.ts" }, "Applied 1 edit"),
  tool("t-bash", "bash", { command: "pnpm check:touched" }, "check passed"),
  tool("t-mcp", "browser_screenshot", { url: "localhost:5555" }, "connection refused", "error"),
  {
    id: "a2",
    role: "assistant",
    model: SONNET,
    status: "complete",
    stopReason: "stop",
    usage: ZERO_USAGE,
    timestamp: NOW - 7 * MIN,
    content: [{ type: "text", text: PROSE }],
  },
  {
    id: "s1",
    role: "system",
    timestamp: NOW - 6 * MIN,
    event: { kind: "model_change", model: GPT, previous: SONNET },
  },
  {
    id: "s2",
    role: "system",
    timestamp: NOW - 6 * MIN,
    event: {
      kind: "compaction",
      tokensBefore: 128_400,
      summary: "- 目标：布局密度\n- 进度：token 已落地",
    },
  },
  {
    id: "s3",
    role: "system",
    timestamp: NOW - 5 * MIN,
    event: { kind: "extension_notice", level: "warning", message: "3 个文件未通过格式检查" },
  },
  {
    id: "s4",
    role: "system",
    timestamp: NOW - 5 * MIN,
    event: {
      kind: "extension_message",
      customType: "review-bot",
      content: [{ type: "text", text: "发现 1 处可能的空指针：`transcript.ts:118` 未判空" }],
    },
  },
  {
    id: "k1",
    role: "task",
    timestamp: NOW - 4 * MIN,
    task: {
      id: "bash:lint",
      kind: "bash",
      description: "pnpm lint",
      status: "completed",
      command: "pnpm lint",
      output: "0 problems",
      exitCode: 0,
      startedAt: NOW - 5 * MIN,
      completedAt: NOW - 4 * MIN,
    },
  },
  {
    id: "u-long",
    role: "user",
    content: [
      {
        type: "text",
        text: Array.from(
          { length: 8 },
          (_, index) => `${index + 1}. 第 ${index + 1} 条要求：保持外观一致。`,
        ).join("\n"),
      },
    ],
    timestamp: NOW - 3 * MIN,
  },
  {
    id: "a-error",
    role: "assistant",
    model: GPT,
    status: "error",
    stopReason: "error",
    errorMessage:
      '429 {"type":"error","error":{"type":"rate_limit_error","message":"Number of request tokens has exceeded your per-minute rate limit"}}',
    usage: ZERO_USAGE,
    timestamp: NOW - 2 * MIN,
    content: [],
  },
  {
    id: "u2",
    role: "user",
    content: [{ type: "text", text: "再在 design-lab 里加一个整页预览。" }],
    timestamp: NOW - 40_000,
  },
  {
    id: "a3",
    role: "assistant",
    model: GPT,
    status: "streaming",
    timestamp: NOW - 30_000,
    content: [
      { type: "thinking", thinking: "整页用吃 props 的叶子组件拼，数据走 fixture。" },
      ...calls(["t-live", "bash", { command: "pnpm test" }]),
    ],
  },
  tool("t-live", "bash", { command: "pnpm test" }, "", "running"),
]
const PAGE_TIMINGS: TurnTiming[] = [
  { userId: "u1", startedAt: NOW - 9 * MIN, endedAt: NOW - 7 * MIN, outcome: "complete" },
  { userId: "u-long", startedAt: NOW - 3 * MIN, endedAt: NOW - 2 * MIN, outcome: "error" },
  { userId: "u2", startedAt: NOW - 40_000, outcome: "running" },
]
const PAGE_CATALOG: ComposerVendor[] = [
  {
    id: "anthropic",
    name: "Anthropic",
    models: [
      { id: "claude-sonnet-4-5", name: "Claude Sonnet 4.5", thinkingLevels: ["low", "high"] },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    models: [{ id: "gpt-5", name: "GPT-5", thinkingLevels: ["low", "medium", "high"] }],
  },
]
const PAGE_PRESET: ComposerPreset = { model: GPT, thinkingLevel: "medium" }
const PAGE_USAGE: ContextUsageEstimate = {
  used: 84_000,
  window: 200_000,
  mcpToolCount: 6,
  segments: {
    systemPrompt: 6_000,
    memory: 2_000,
    skills: 3_000,
    tools: 12_000,
    mcpTools: 4_000,
    toolResults: 21_000,
    conversation: 36_000,
    other: 0,
    idle: 116_000,
  },
}
const PAGE_TASKS: Task[] = [
  {
    id: "agent:review:1",
    kind: "agent",
    description: "审查改动",
    status: "running",
    prompt: "审查本次改动",
    steps: ["读取 diff", "检查 token"],
    tokens: 12_400,
    startedAt: NOW - 2 * MIN,
  },
  {
    id: "bash:dev",
    kind: "bash",
    description: "pnpm dev",
    status: "running",
    command: "pnpm dev",
    output: "ready in 820ms",
    startedAt: NOW - 8 * MIN,
  },
  {
    id: "bash:test",
    kind: "bash",
    description: "pnpm test",
    status: "failed",
    command: "pnpm test",
    output: "1 failed",
    exitCode: 1,
    error: "exit 1",
    startedAt: NOW - 6 * MIN,
    completedAt: NOW - 5 * MIN,
  },
]
const PAGE_DIALOG: ExtensionUiDialog = {
  id: "page-select",
  method: "select",
  title: "部署到哪个环境？",
  options: ["staging", "production", "preview"],
}

const PAGE_QUEUED_PROMPTS = [
  "检查待发队列拖拽排序和落位弹簧",
  "把侧栏置顶分组调成三条方便试拖",
  "跑完测试后截一张 compact 的图",
  "切到减弱动画模式确认只保留落点线",
]

const noop = () => {}
const resolved = async () => undefined
const PAGE_MODELS: ModelMetadata[] = PAGE_CATALOG.flatMap((vendor) =>
  vendor.models.map((model) => ({
    provider: vendor.id,
    id: model.id,
    name: model.name,
    api: vendor.id,
    reasoning: true,
    input: ["text", "image"],
    contextWindow: 200_000,
    maxTokens: 32_000,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    supportedThinkingLevels: ["low", "medium", "high"],
    authenticated: true,
  })),
)

function snapshotOf(id: string): SessionSnapshot {
  const meta = PAGE_SESSIONS.find((item) => item.id === id) ?? PAGE_SESSIONS[0]!
  return {
    id,
    name: meta.sessionName ?? "",
    cwd: meta.cwd ?? "",
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt ?? meta.createdAt,
    phase: id === PAGE_SESSION_ID ? "turn" : "idle",
    model: PAGE_PRESET.model,
    thinkingLevel: "medium",
    attached: true,
    locked: false,
    revision: 1,
    transcript: [],
    queuedSteer: [],
    queuedSteerCount: 0,
    tasks: PAGE_TASKS,
    notices: [],
  }
}

const sentBySession = ref<Record<string, TranscriptItem[]>>({})

function transcriptOf(id: string): TranscriptItem[] {
  const base = id === PAGE_SESSION_ID ? PAGE_TRANSCRIPT : PAGE_TRANSCRIPT.slice(0, 8)
  return [...base, ...(sentBySession.value[id] ?? [])]
}

function createPageSession(): SessionContext {
  const sessionId = ref<string | undefined>(PAGE_SESSION_ID)
  const snapshot = computed(() => (sessionId.value ? snapshotOf(sessionId.value) : undefined))
  const projection = computed(() =>
    snapshot.value ? projectSessionSnapshot(snapshot.value) : undefined,
  )
  const clientState = computed(() => emptyClientState())
  const draft = ref("把 compact 的头部高也对齐到 40px")
  const historyFailed = ref(true)
  const failing = computed(() => historyFailed.value && sessionId.value === PAGE_HISTORY_FAILED_ID)
  return {
    sessionId,
    projection,
    phase: computed(() => projection.value?.phase),
    running: computed(() => projection.value?.running ?? false),
    backgroundRunningIds: computed(() => new Set(["page-running"])),
    turnPending: computed(() => sessionId.value === PAGE_SESSION_ID),
    sessionPending: computed(() => false),
    connected: computed(() => true),
    connectionError: shallowRef<Error>(),
    reconnecting: shallowRef(false),
    reconnectFailed: shallowRef(false),
    reconnectNow: resolved,
    historyError: computed(() => undefined),
    historyFailed: failing,
    retryHistory: () =>
      new Promise<void>((resolve) =>
        setTimeout(() => {
          historyFailed.value = false
          resolve()
        }, 1200),
      ),
    transcript: computed(() =>
      sessionId.value && !failing.value ? transcriptOf(sessionId.value) : [],
    ),
    welcome: computed(() => !sessionId.value),
    loadHistory: resolved,
    historyFresh: () => true,
    turnTimings: computed(() => PAGE_TIMINGS),
    sessionCwd: computed(() => snapshot.value?.cwd),
    contextUsage: computed(() => projectContextUsage(PAGE_USAGE)),
    tasks: computed(() => PAGE_TASKS),
    stopTask: resolved,
    recordAskAnswers: resolved,
    snapshot,
    setModel: resolved,
    setThinking: resolved,
    setPresetPort: noop,
    prompt: computed({ get: () => draft.value, set: (value) => (draft.value = value) }),
    clientState,
    creating: ref<string>(),
    submitting: computed(() => false),
    aborting: computed(() => false),
    createSession: resolved,
    sendPrompt: async (text: string) => {
      const id = sessionId.value

      if (!id) return false
      const item: TranscriptItem = {
        id: `page-sent-${Date.now()}`,
        role: "user",
        content: [{ type: "text", text }],
        timestamp: Date.now(),
      }

      sentBySession.value = {
        ...sentBySession.value,
        [id]: [...(sentBySession.value[id] ?? []), item],
      }
      draft.value = ""
      return true
    },
    steer: resolved,
    setWelcomeHandoff: noop,
    transcriptFor: (id: string) => transcriptOf(id),
    externalTurn: computed(() => false),
    takeover: resolved,
    abortSession: resolved,
    reloadRevision: ref(0),
    initialize: resolved,
    remote: shallowRef(),
    teardown: noop,
  } as unknown as SessionContext
}

function createPagePreset(): ComposerPresetContext {
  const preset = ref<ComposerPreset | undefined>(PAGE_PRESET)
  return {
    catalog: computed(() => PAGE_CATALOG),
    preset: computed({ get: () => preset.value, set: (next) => (preset.value = next) }),
    switchLocked: computed(() => false),
  } as unknown as ComposerPresetContext
}

function createPageNav(session: SessionContext): NavContext {
  const allSessions = ref<SessionMetadata[]>(PAGE_SESSIONS)
  const pinnedOrder = ref<string[]>([...PAGE_PINNED])
  const pinnedIds = computed(() => new Set(pinnedOrder.value))
  const settledSet = ref(
    new Set(PAGE_SESSIONS.filter((item) => pagePlacement(item.id).settled).map((item) => item.id)),
  )
  const expandedSections = ref(new Set<string>())
  const moreBySection = ref<Record<string, number>>({})

  function sectionsFor(
    include?: MaybeRefOrGetter<((item: SessionMetadata) => boolean) | undefined>,
  ) {
    return computed<SidebarSection[]>(() => {
      const filter = include === undefined ? undefined : toValue(include)
      return sidebarSections({
        sessions: filter ? allSessions.value.filter(filter) : allSessions.value,
        pinnedOrder: pinnedOrder.value,
        placement: (id: string) => ({
          ...pagePlacement(id),
          settled: settledSet.value.has(id),
        }),
        moreBySection: moreBySection.value,
      })
    })
  }

  function unsettle(id: string) {
    if (!settledSet.value.has(id)) return
    const next = new Set(settledSet.value)

    next.delete(id)
    settledSet.value = next
  }

  function settle(id: string) {
    if (!settledSet.value.has(id)) {
      const next = new Set(settledSet.value)

      next.add(id)
      settledSet.value = next
    }

    if (pinnedIds.value.has(id)) {
      pinnedOrder.value = pinnedOrder.value.filter((item) => item !== id)
    }
  }

  function toggle(set: typeof expandedSections, key: string) {
    const next = new Set(set.value)

    if (next.has(key)) next.delete(key)
    else next.add(key)
    set.value = next
  }

  return {
    groups: computed(() => PAGE_GROUPS),
    allSessions,
    listedSessions: allSessions,
    searchSessions: allSessions,
    revealSession: () => true,
    projectByCwd: computed(() => new Map()),
    runningIds: computed(() => new Set(Object.keys(PAGE_RUNNING_SINCE))),
    cardFootById: computed(() => PAGE_FOOTS),
    revealMore: (key: string) =>
      (moreBySection.value = {
        ...moreBySection.value,
        [key]: (moreBySection.value[key] ?? 0) + 1,
      }),
    collapseGroup: (key: string) => (moreBySection.value = { ...moreBySection.value, [key]: 0 }),
    sectionsFor,
    moreBySection,
    runningSince: shallowRef(PAGE_RUNNING_SINCE),
    settledIds: computed(() => settledSet.value),
    settle,
    unsettle,
    expandedSections,
    toggleSection: (key: string) => toggle(expandedSections, key),
    expandSection: noop,
    pinnedIds,
    pinnedSessions: computed(() =>
      pinnedOrder.value.flatMap((id) => {
        const match = PAGE_SESSIONS.find((item) => item.id === id)
        return match ? [match] : []
      }),
    ),
    togglePinned: (id: string) => {
      if (pinnedIds.value.has(id)) {
        pinnedOrder.value = pinnedOrder.value.filter((item) => item !== id)
        return
      }

      unsettle(id)
      pinnedOrder.value = [...pinnedOrder.value, id]
    },
    reorderPinned: (id: string, toIndex: number) => {
      if (!pinnedIds.value.has(id)) return
      pinnedOrder.value = moveSessionId(pinnedOrder.value, id, toIndex)
    },
    pinAt: (id: string, toIndex: number) => {
      unsettle(id)
      pinnedOrder.value = moveSessionId(pinnedOrder.value, id, toIndex)
    },
    addingWorkspace: ref(false),
    connected: computed(() => true),
    navError: shallowRef(""),
    lastCwd: ref(PAGE_GROUPS[0]!.canonicalPath),
    activeWorkspaceId: computed(() => session.projection.value?.cwd),
    highlightedSessionId: computed(() => session.sessionId.value),
    openSession: (id: string) => {
      ;(session.sessionId as { value: string | undefined }).value = id
    },
    primeSession: noop,
    closeSession: noop,
    cancelPendingOpen: noop,
    setDraftSession: noop,
    addWorkspace: resolved,
    workspaceRows: computed(() =>
      buildWorkspaceRows({
        paths: PAGE_GROUPS.map((group) => group.canonicalPath),
        hidden: [],
        sessions: [],
        runningIds: new Set(),
        pinned: [],
        nameOf: workspaceName,
      }),
    ),
    projectIcon: ProjectIcon,
    projectIconDialog: ProjectIconDialog,
    deleteWorkspace: resolved,
    restoreWorkspace: noop,
    toggleProjectPinned: noop,
    renameSession: resolved,
    deleteSession: resolved,
    deleteSessions: resolved,
    archiveSessions: resolved,
    unarchiveSessions: resolved,
  } as unknown as NavContext
}

const session = createPageSession()
const preset = createPagePreset()
const settingsOpen = ref(false)
const paneCenterX = shallowRef<number>()
const buckets = provideSharedBuckets()

watchEffect(() => {
  setToastAnchorX(
    settingsOpen.value || paneCenterX.value === undefined
      ? undefined
      : `${Math.round(paneCenterX.value)}px`,
  )
})

provide(transcriptModelsKey, ref(PAGE_MODELS))

const nav = createPageNav(session)
const host = providePanelHost(computed(() => session.sessionId.value))

provide(navKey, nav)

const extensionUi = provideExtensionUi(
  { client: shallowRef() } as unknown as Parameters<typeof provideExtensionUi>[0],
  session as unknown as Parameters<typeof provideExtensionUi>[1],
  host,
)

extensionUi.dialogs.value = [{ sessionId: PAGE_SESSION_ID, request: PAGE_DIALOG }]

onMounted(() => {
  toastStatus("lint 规则已更新", { tone: "info" })
  pushNotification({
    id: "lab-unread-waiting",
    title: "等你确认",
    body: "Banner 文案收敛",
    tone: "warning",
    keepUntilResolved: true,
    sessionId: "page-unread",
    action: {
      label: "打开",
      run: () => nav.openSession("page-unread"),
    },
  })
  pushNotification({
    id: "lab-bg-done",
    title: "侧栏虚拟滚动",
    body: "这一轮已完成",
    tone: "success",
    sessionId: "page-running",
    action: {
      label: "打开",
      run: () => nav.openSession("page-running"),
    },
  })
})

onBeforeUnmount(() => {
  setToastAnchorX(undefined)
  dismissToast()
  resetNotifications()
})

const queue = useComposerQueue(buckets)

queue.setKey(PAGE_SESSION_ID)
for (const text of PAGE_QUEUED_PROMPTS) queue.enqueue(text)

onBeforeRouteLeave((to) => to.path.startsWith("/design"))
</script>

<style scoped>
.lab-back {
  position: fixed;
  z-index: var(--z-drawer);
  inset-block-end: var(--space-md);
  inset-inline-end: var(--space-md);
}
</style>
