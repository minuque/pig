import { shallowRef, watch } from "vue"
import { useEventListener } from "@vueuse/core"
import type { GitDiff } from "@/types/common-type.js"
import { readGitDiff } from "@client/platform.js"

export function useRailGit(cwd: () => string | undefined, running: () => boolean) {
  const diff = shallowRef<GitDiff | null>(null)
  let seq = 0

  async function refresh() {
    const dir = cwd()
    const id = ++seq
    const next = dir ? await readGitDiff(dir).catch(() => null) : null

    if (id === seq) diff.value = next
  }

  watch(
    [cwd, running],
    ([dir, busy], previous) => {
      if (dir !== previous?.[0]) diff.value = null

      if (dir !== previous?.[0] || !busy) void refresh()
    },
    { immediate: true },
  )

  useEventListener(window, "focus", () => void refresh())

  return diff
}
