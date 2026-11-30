import type { Component, ComputedRef, Ref } from "vue"

export interface WorkspaceRow {
  readonly path: string
  readonly name: string
  readonly count: number
  readonly pinned: boolean
  readonly removable: boolean
}

export interface WorkspacesController {
  readonly workspaceRows: ComputedRef<readonly WorkspaceRow[]>
  readonly addingWorkspace: Readonly<Ref<boolean>>
  readonly projectIcon: Component
  addWorkspace(): Promise<string | undefined>
  removeWorkspace(path: string): void
  toggleProjectPinned(path: string): void
}

export function buildWorkspaceRows(input: {
  groups: readonly { canonicalPath: string; sessions: readonly unknown[] }[]
  listed: readonly string[]
  pinned: readonly string[]
  nameOf: (path: string) => string
}): WorkspaceRow[] {
  const listed = new Set(input.listed)
  const pinned = new Set(input.pinned)
  const rows = input.groups.map((group) => ({
    path: group.canonicalPath,
    name: input.nameOf(group.canonicalPath),
    count: group.sessions.length,
    pinned: pinned.has(group.canonicalPath),
    removable: listed.has(group.canonicalPath) && group.sessions.length === 0,
  }))

  return [...rows.filter((row) => row.pinned), ...rows.filter((row) => !row.pinned)]
}
