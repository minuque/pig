import { describe, expect, it } from "vitest"
import { buildWorkspaceRows } from "@features/settings/lib/workspaces-view.js"

describe("buildWorkspaceRows", () => {
  it("置顶排前、隐藏排后，会话数含归档并标出运行中", () => {
    const rows = buildWorkspaceRows({
      paths: ["/a", "/b", "/c"],
      hidden: ["/d"],
      sessions: [
        { id: "1", cwd: "/a" },
        { id: "2", cwd: "/c" },
        { id: "3", cwd: "/c" },
        { id: "4", cwd: "/d" },
      ],
      archivedIds: new Set(["3"]),
      runningIds: new Set(["1"]),
      pinned: ["/c"],
      nameOf: (path) => path.slice(1),
    })

    expect(rows.map((row) => [row.path, row.count, row.archived, row.running, row.hidden])).toEqual(
      [
        ["/c", 2, 1, false, false],
        ["/a", 1, 0, true, false],
        ["/b", 0, 0, false, false],
        ["/d", 1, 0, false, true],
      ],
    )
  })
})
