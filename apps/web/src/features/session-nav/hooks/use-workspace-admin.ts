import { computed, defineAsyncComponent, type ComputedRef } from "vue"
import type { SessionMetadata } from "@/types/common-type.js"
import { canonicalizeWorkspacePath, type useLocalWorkspaces } from "@client/local-cwd.js"
import ProjectIcon from "@features/session-nav/components/ProjectIcon.vue"
import { useProjectPrefs } from "@features/session-nav/hooks/use-project-prefs.js"
import { workspaceName } from "@features/session-nav/lib/format.js"
import { buildWorkspaceRows, type WorkspacesController } from "@features/settings/index.js"

const ProjectIconDialog = defineAsyncComponent(
  () => import("@features/session-nav/components/ProjectIconDialog.vue"),
)

export function useWorkspaceAdmin(input: {
  local: ReturnType<typeof useLocalWorkspaces>
  groups: ComputedRef<readonly { canonicalPath: string }[]>
  allSessions: ComputedRef<readonly SessionMetadata[]>
  runningIds: ComputedRef<ReadonlySet<string>>
  addWorkspace(): Promise<string | undefined>
  addingWorkspace: WorkspacesController["addingWorkspace"]
  deleteSessions(ids: readonly string[]): Promise<void>
  dropDraftSession(path: string): void
}): WorkspacesController {
  const projects = useProjectPrefs()
  const sessions = computed(() =>
    input.allSessions.value.map((session) => ({
      id: session.id,
      cwd: session.cwd ? canonicalizeWorkspacePath(session.cwd) : undefined,
    })),
  )

  function idsIn(path: string): string[] {
    return sessions.value.filter((session) => session.cwd === path).map((session) => session.id)
  }

  async function deleteWorkspace(path: string, withSessions: boolean): Promise<void> {
    const ids = idsIn(path)

    if (withSessions && ids.some((id) => input.runningIds.value.has(id))) return

    if (projects.isPinned(path)) projects.togglePinned(path)

    if (withSessions && ids.length) await input.deleteSessions(ids)
    input.local.remove(path)
    input.dropDraftSession(path)

    if (!withSessions && ids.length) input.local.hide(path)
  }

  return {
    workspaceRows: computed(() =>
      buildWorkspaceRows({
        paths: input.groups.value.map((group) => group.canonicalPath),
        hidden: input.local.hidden.value,
        sessions: sessions.value,
        runningIds: input.runningIds.value,
        pinned: projects.prefs.value.pinned,
        nameOf: workspaceName,
      }),
    ),
    addingWorkspace: input.addingWorkspace,
    projectIcon: ProjectIcon,
    projectIconDialog: ProjectIconDialog,
    addWorkspace: input.addWorkspace,
    deleteWorkspace,
    restoreWorkspace: input.local.unhide,
    toggleProjectPinned: projects.togglePinned,
  }
}
