import { shallowRef, watch } from "vue"
import { useEventListener } from "@vueuse/core"
import type { GitDiff } from "@/types/common-type.js"
import { readGitDiff } from "@client/platform.js"

const GIT_CACHE_MAX = 32
const gitCache = new Map<string, GitDiff | null>()

function storeGitCache(dir: string, value: GitDiff | null) {
  if (gitCache.has(dir)) gitCache.delete(dir)
  else if (gitCache.size >= GIT_CACHE_MAX) {
    const oldest = gitCache.keys().next().value

    if (oldest !== undefined) gitCache.delete(oldest)
  }

  gitCache.set(dir, value)
}

export function useRailGit(cwd: () => string | undefined, running: () => boolean) {
  const initialDir = cwd()
  const diff = shallowRef<GitDiff | null>(
    initialDir && gitCache.has(initialDir) ? (gitCache.get(initialDir) ?? null) : null,
  )
  const loading = shallowRef(Boolean(initialDir && !gitCache.has(initialDir)))
  let seq = 0

  async function refresh() {
    const dir = cwd()
    const id = ++seq

    if (!dir) {
      diff.value = null
      loading.value = false
      return
    }

    if (!gitCache.has(dir)) loading.value = true
    const next = await readGitDiff(dir).catch(() => null)
    storeGitCache(dir, next)

    if (id === seq) {
      diff.value = next
      loading.value = false
    }
  }

  watch(
    [cwd, running],
    ([dir, busy], previous) => {
      if (dir !== previous?.[0]) {
        if (dir && gitCache.has(dir)) {
          diff.value = gitCache.get(dir) ?? null
          loading.value = false
        } else {
          diff.value = null
          loading.value = Boolean(dir)
        }
      }

      if (dir !== previous?.[0] || !busy) void refresh()
    },
    { immediate: true },
  )

  useEventListener(window, "focus", () => void refresh())

  return { diff, loading }
}
