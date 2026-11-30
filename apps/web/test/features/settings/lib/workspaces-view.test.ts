import { describe, expect, it } from "vitest"
import { buildWorkspaceRows } from "@features/settings/lib/workspaces-view.js"

describe("buildWorkspaceRows", () => {
  it("只让没有会话的已添加目录可移除，置顶目录排在前面", () => {
    const rows = buildWorkspaceRows({
      groups: [
        { canonicalPath: "/a", sessions: [{}] },
        { canonicalPath: "/b", sessions: [] },
        { canonicalPath: "/c", sessions: [{}, {}] },
      ],
      listed: ["/a", "/b"],
      pinned: ["/c"],
      nameOf: (path) => path.slice(1),
    })

    expect(rows.map((row) => [row.path, row.count, row.pinned, row.removable])).toEqual([
      ["/c", 2, true, false],
      ["/a", 1, false, false],
      ["/b", 0, false, true],
    ])
  })
})
