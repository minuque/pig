import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from "vue"
import type { SessionMetadata } from "@/types/common-type.js"
import { moveSessionId } from "@features/session-nav/lib/session-list.js"
import { readJson, readStringArray, writeJson } from "@utils/storage.js"

const PINNED_KEY = "pig.sidebarPinnedSessions"
const SETTLED_KEY = "pig.sidebarSettledSessions"
const FINISHED_KEY = "pig.sidebarFinished"

type TurnResult = "complete" | "error"

export function useSessionMarkers(
  sessions: MaybeRefOrGetter<readonly SessionMetadata[]>,
  activeSessionId: MaybeRefOrGetter<string | undefined>,
) {
  const shownIds = () => {
    const value = toValue(activeSessionId)
    return value ? [value] : []
  }
  const pinnedIdList = shallowRef(readStringArray(PINNED_KEY))
  const settledIdList = shallowRef(readStringArray(SETTLED_KEY))
  const finishedById = shallowRef<Record<string, TurnResult>>(
    readJson<Record<string, TurnResult>>(FINISHED_KEY) ?? {},
  )
  const pinnedIds = computed(() => new Set(pinnedIdList.value))
  const settledIds = computed(() => new Set(settledIdList.value))
  const pinnedSessions = computed(() =>
    toValue(sessions).filter((session) => pinnedIds.value.has(session.id)),
  )

  function togglePinned(id: string): void {
    if (pinnedIds.value.has(id)) {
      pinnedIdList.value = pinnedIdList.value.filter((item) => item !== id)
      writeJson(PINNED_KEY, pinnedIdList.value)
      return
    }

    unsettle(id)
    pinnedIdList.value = [...pinnedIdList.value, id]
    writeJson(PINNED_KEY, pinnedIdList.value)
  }

  function reorderPinned(id: string, toIndex: number): void {
    if (!pinnedIds.value.has(id)) return
    pinnedIdList.value = moveSessionId(pinnedIdList.value, id, toIndex)
    writeJson(PINNED_KEY, pinnedIdList.value)
  }

  function pinAt(id: string, toIndex: number): void {
    unsettle(id)
    pinnedIdList.value = moveSessionId(pinnedIdList.value, id, toIndex)
    writeJson(PINNED_KEY, pinnedIdList.value)
  }

  function settle(id: string): void {
    if (settledIds.value.has(id)) return
    settledIdList.value = [...settledIdList.value, id]
    writeJson(SETTLED_KEY, settledIdList.value)
    pinnedIdList.value = pinnedIdList.value.filter((item) => item !== id)
    writeJson(PINNED_KEY, pinnedIdList.value)
  }

  function unsettle(id: string): void {
    if (!settledIds.value.has(id)) return
    settledIdList.value = settledIdList.value.filter((item) => item !== id)
    writeJson(SETTLED_KEY, settledIdList.value)
  }

  function writeFinished(next: Record<string, TurnResult>): void {
    finishedById.value = next
    writeJson(FINISHED_KEY, next)
  }

  function markFinished(id: string, result: TurnResult): void {
    if (shownIds().includes(id) || finishedById.value[id] === result) return
    writeFinished({ ...finishedById.value, [id]: result })
  }

  function finishedOf(id: string): TurnResult | undefined {
    return finishedById.value[id]
  }

  watch(
    shownIds,
    (ids) => {
      const seen = ids.filter((id) => id in finishedById.value)

      if (!seen.length) return
      const next = { ...finishedById.value }

      for (const id of seen) delete next[id]
      writeFinished(next)
    },
    { immediate: true },
  )

  watch(
    () => toValue(sessions),
    (list) => {
      const ids = new Set(list.map((session) => session.id))
      const nextSettled = settledIdList.value.filter((id) => ids.has(id))

      if (nextSettled.length !== settledIdList.value.length) {
        settledIdList.value = nextSettled
        writeJson(SETTLED_KEY, nextSettled)
      }

      const gone = Object.keys(finishedById.value).filter((id) => !ids.has(id))

      if (!gone.length) return
      const next = { ...finishedById.value }

      for (const id of gone) delete next[id]
      writeFinished(next)
    },
  )
  return {
    pinnedIds,
    pinnedOrder: computed(() => pinnedIdList.value),
    pinnedSessions,
    togglePinned,
    reorderPinned,
    pinAt,
    settledIds,
    markFinished,
    finishedOf,
    settle,
    unsettle,
  }
}
