import { describe, expect, it } from "vitest"
import type { SessionMetadata, TranscriptItem } from "@/types/common-type.js"
import {
  conversationItemCount,
  filterSessionsForSearch,
  groupSessionsByProject,
  locateSession,
  moveSessionId,
  sessionCardFoot,
  sessionOutcome,
  sessionInProjects,
  sidebarSections,
} from "@features/session-nav/lib/session-list.js"

describe("groupSessionsByProject", () => {
  it("本地目录在前，无 cwd 不进组，组内按最近活动，Windows 路径对齐", () => {
    const groups = groupSessionsByProject(
      [
        { id: "s1", createdAt: 1, cwd: "/b" },
        { id: "s2", createdAt: 2, cwd: "/a" },
        { id: "s3", createdAt: 3 },
        { id: "old", createdAt: 1, cwd: "/a" },
        { id: "open", createdAt: 1, cwd: "G:\\AICode\\pig" },
      ],
      ["/a", "/b", "g:/AICode/pig", "G:\\aicode\\pig", "/empty"],
    )

    expect(groups.map((group) => group.canonicalPath)).toEqual([
      "/a",
      "/b",
      "g:/aicode/pig",
      "/empty",
    ])
    expect(groups[0]?.sessions.map((session) => session.id)).toEqual(["s2", "old"])
    expect(groups[2]?.sessions.map((session) => session.id)).toEqual(["open"])
    expect(groups[3]?.sessions).toEqual([])
  })
})

describe("filterSessionsForSearch", () => {
  it("按标题或目录名过滤，空查询原样返回", () => {
    const sessions: SessionMetadata[] = [
      { id: "a", createdAt: 1, cwd: "/repo/pig", sessionName: "渲染性能" },
      { id: "b", createdAt: 2, cwd: "/repo/tmp", sessionName: "Friendly Greeting" },
    ]

    expect(filterSessionsForSearch(sessions, "").map((session) => session.id)).toEqual(["a", "b"])
    expect(filterSessionsForSearch(sessions, "  greeting ").map((session) => session.id)).toEqual([
      "b",
    ])
    expect(filterSessionsForSearch(sessions, "PIG").map((session) => session.id)).toEqual(["a"])
  })
})

function transcriptItem(
  partial: Partial<TranscriptItem> & { role: TranscriptItem["role"] },
): TranscriptItem {
  return {
    id: "e1",
    timestamp: 0,
    content: [],
    ...partial,
  } as TranscriptItem
}

describe("sidebarSections", () => {
  const now = new Date(2026, 5, 10, 12, 0, 0).getTime()
  const idle = () => ({ running: false, settled: false })
  const base = {
    moreBySection: {},
    placement: idle,
  }

  it("按最近活动倒序排进一个收件箱", () => {
    const sections = sidebarSections({
      ...base,
      sessions: [
        { id: "old", createdAt: 1, updatedAt: now - 40_000, cwd: "/a" },
        { id: "new1", createdAt: 1, updatedAt: now - 1000, cwd: "/a" },
        { id: "new2", createdAt: 2, updatedAt: now - 500, cwd: "/b" },
      ],
    })

    expect(sections.map((section) => section.key)).toEqual(["active", "settled"])
    expect(sections[0]?.sessions.map((session) => session.id)).toEqual(["new2", "new1", "old"])
    expect(sections[1]?.sessions).toEqual([])
  })

  it("置顶分区按存储顺序在前，不进收件箱", () => {
    const sections = sidebarSections({
      ...base,
      pinnedOrder: ["a1", "b1"],
      sessions: [
        { id: "a1", createdAt: 1, updatedAt: now - 1000, cwd: "/a" },
        { id: "b1", createdAt: 2, updatedAt: now - 2000, cwd: "/b" },
        { id: "c1", createdAt: 3, updatedAt: now - 500, cwd: "/a" },
      ],
    })

    expect(sections.map((section) => section.key)).toEqual(["pinned", "active", "settled"])
    expect(sections[0]?.sessions.map((session) => session.id)).toEqual(["a1", "b1"])
    expect(sections[1]?.sessions.map((session) => session.id)).toEqual(["c1"])
  })

  it("工作中与已归档各自成段，置顶不会盖过已归档", () => {
    const sections = sidebarSections({
      ...base,
      pinnedOrder: ["a1", "b1"],
      placement: (id: string) => ({
        running: id === "run",
        settled: id === "done" || id === "b1",
      }),
      sessions: [
        { id: "a1", createdAt: 1, updatedAt: now - 1000, cwd: "/a" },
        { id: "b1", createdAt: 2, updatedAt: now - 2000, cwd: "/b" },
        { id: "done", createdAt: 4, updatedAt: now - 400, cwd: "/a" },
        { id: "run", createdAt: 5, updatedAt: now - 500, cwd: "/a" },
        { id: "rest", createdAt: 6, updatedAt: now - 600, cwd: "/a" },
      ],
    })

    expect(sections.map((section) => section.key)).toEqual([
      "pinned",
      "active",
      "working",
      "settled",
    ])
    expect(sections[0]?.sessions.map((session) => session.id)).toEqual(["a1"])
    expect(sections[1]?.sessions.map((session) => session.id)).toEqual(["rest"])
    expect(sections[2]?.sessions.map((session) => session.id)).toEqual(["run"])
    expect(sections[3]?.sessions.map((session) => session.id)).toEqual(["done", "b1"])
  })

  it("只有归档段分页：首屏 10 条，每次多放 25 条", () => {
    const sessions = Array.from({ length: 40 }, (_, index) => ({
      id: `s${index}`,
      createdAt: index,
      updatedAt: index,
      cwd: "/a",
    }))
    const sections = sidebarSections({
      ...base,
      placement: () => ({ running: false, settled: true }),
      sessions,
    })

    expect(sections[0]?.key).toBe("settled")
    expect(sections[0]?.sessions).toHaveLength(10)
    expect(sections[0]?.total).toBe(40)
    expect(sections[0]?.shown).toBe(10)

    const more = sidebarSections({
      ...base,
      placement: () => ({ running: false, settled: true }),
      moreBySection: { settled: 1 },
      sessions,
    })

    expect(more[0]?.sessions).toHaveLength(35)
  })

  it("打开中的已归档会话排在已完成段首并带归档标记，不进置顶", () => {
    const sections = sidebarSections({
      ...base,
      pinnedOrder: ["arc"],
      placement: (id: string) => ({ running: false, settled: id === "done" }),
      archivedId: "arc",
      sessions: [
        { id: "done", createdAt: 1, updatedAt: now - 100, cwd: "/a" },
        { id: "arc", createdAt: 2, updatedAt: now - 9000, cwd: "/a" },
      ],
    })

    expect(sections.map((section) => section.key)).toEqual(["settled"])
    expect(sections[0]?.sessions.map((session) => [session.id, session.archived])).toEqual([
      ["arc", true],
      ["done", undefined],
    ])
  })
})

describe("locateSession", () => {
  it("返回会话所在分段与需要展开的页数", () => {
    const sessions = Array.from({ length: 40 }, (_, index) => ({
      id: `s${index}`,
      createdAt: index,
      updatedAt: index,
      cwd: "/a",
    }))
    const input = { sessions, placement: () => ({ running: false, settled: true }) }

    expect(locateSession(input, "s30")).toEqual({ key: "settled", more: 0 })
    expect(locateSession(input, "s0")).toEqual({ key: "settled", more: 2 })
    expect(locateSession(input, "missing")).toBeUndefined()
  })
})

describe("session card foot", () => {
  it("空失败助手句不计条数；打开中用 live 覆盖磁盘卡片", () => {
    const user = transcriptItem({ role: "user", content: [{ type: "text", text: "ping" }] })
    const timeout = transcriptItem({
      id: "a1",
      role: "assistant",
      status: "error",
      errorMessage: "Request timed out.",
      content: [],
    })

    expect(conversationItemCount([user, timeout, timeout])).toBe(1)
    expect(sessionOutcome([user, timeout])).toBe("error")

    const extras = new Map([
      ["s1", { messageCount: 2, model: { provider: "openai", id: "gpt-4" } }],
    ])

    expect(
      sessionCardFoot("s1", extras, {
        sessionId: "s1",
        messageCount: 5,
        model: { provider: "anthropic", id: "claude" },
      }),
    ).toEqual({
      messageCount: 5,
      outcome: undefined,
      model: { provider: "anthropic", id: "claude" },
    })
    expect(sessionCardFoot("s1", extras, undefined)).toEqual({
      messageCount: 2,
      outcome: undefined,
      model: { provider: "openai", id: "gpt-4" },
    })
  })
})

describe("moveSessionId", () => {
  it("往未置顶列表里插：slot 按置顶行计，原表不动", () => {
    expect(moveSessionId(["a", "b"], "c", 0)).toEqual(["c", "a", "b"])
    expect(moveSessionId(["a", "b"], "c", 2)).toEqual(["a", "b", "c"])
    expect(moveSessionId(["a", "b"], "c", 99)).toEqual(["a", "b", "c"])
  })

  it("在置顶列表内挪：slot 按移动前的行计，向下不越过目标之后的项", () => {
    expect(moveSessionId(["a", "b", "c"], "a", 2)).toEqual(["b", "a", "c"])
    expect(moveSessionId(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"])
    expect(moveSessionId(["a", "b", "c"], "b", 1)).toEqual(["a", "b", "c"])
  })
})

describe("sessionInProjects", () => {
  it("空集合放行全部会话", () => {
    expect(sessionInProjects("/repo/a", new Set())).toBe(true)
    expect(sessionInProjects(undefined, new Set())).toBe(true)
  })

  it("按 canonical 路径命中选中的项目", () => {
    const selected = new Set(["g:/aicode/pig"])

    expect(sessionInProjects(String.raw`G:\AICode\pig`, selected)).toBe(true)
    expect(sessionInProjects("/repo/other", selected)).toBe(false)
  })

  it("多选命中任一项目，缺 cwd 不命中", () => {
    const selected = new Set(["/repo/a", "/repo/b"])

    expect(sessionInProjects("/repo/a", selected)).toBe(true)
    expect(sessionInProjects("/repo/b", selected)).toBe(true)
    expect(sessionInProjects("/repo/c", selected)).toBe(false)
    expect(sessionInProjects(undefined, selected)).toBe(false)
  })
})
