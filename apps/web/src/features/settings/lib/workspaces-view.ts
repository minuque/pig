import type { Component, ComputedRef, Ref } from "vue"

export interface WorkspaceRow {
  readonly path: string
  readonly name: string
  readonly count: number
  readonly archived: number
  readonly running: boolean
  readonly pinned: boolean
  readonly hidden: boolean
}

export interface WorkspacesController {
  readonly workspaceRows: ComputedRef<readonly WorkspaceRow[]>
  readonly addingWorkspace: Readonly<Ref<boolean>>
  readonly projectIcon: Component
  readonly projectIconDialog: Component
  addWorkspace(): Promise<string | undefined>
  deleteWorkspace(path: string, withSessions: boolean): Promise<void>
  restoreWorkspace(path: string): void
  toggleProjectPinned(path: string): void
}

export function buildWorkspaceRows(input: {
  paths: readonly string[]
  hidden: readonly string[]
  sessions: readonly { id: string; cwd: string | undefined }[]
  archivedIds: ReadonlySet<string>
  runningIds: ReadonlySet<string>
  pinned: readonly string[]
  nameOf: (path: string) => string
}): WorkspaceRow[] {
  const pinned = new Set(input.pinned)
  const hidden = new Set(input.hidden)
  const byPath = new Map<string, string[]>()

  for (const session of input.sessions) {
    if (!session.cwd) continue
    const list = byPath.get(session.cwd)

    if (list) list.push(session.id)
    else byPath.set(session.cwd, [session.id])
  }

  const rows = [...new Set([...input.paths, ...input.hidden])].map((path) => {
    const ids = byPath.get(path) ?? []
    return {
      path,
      name: input.nameOf(path),
      count: ids.length,
      archived: ids.filter((id) => input.archivedIds.has(id)).length,
      running: ids.some((id) => input.runningIds.has(id)),
      pinned: pinned.has(path),
      hidden: hidden.has(path),
    }
  })
  const rank = (row: WorkspaceRow) => (row.hidden ? 2 : row.pinned ? 0 : 1)

  return rows.sort((left, right) => rank(left) - rank(right))
}
