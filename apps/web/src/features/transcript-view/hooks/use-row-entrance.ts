import { inject, provide, watch, type InjectionKey } from "vue"
import type { TimelineTurn } from "@features/transcript-view/type.js"

const ENTER_WINDOW_MS = 1000

const rowEntranceKey: InjectionKey<(rowId: string) => boolean> = Symbol("row-entrance")

export function useRowEntrance(
  source: () => { sessionId: string; turns: readonly TimelineTurn[]; live: boolean },
) {
  const seen = new Set<string>()
  const enteredAt = new Map<string, number>()
  let entered = false

  watch(
    source,
    ({ sessionId, turns, live }, prev) => {
      const animate = live && prev?.sessionId === sessionId && prev.turns.length > 0
      const lastTurn = turns.at(-1)

      if (prev?.sessionId !== sessionId) {
        seen.clear()
        enteredAt.clear()
      }

      for (const turn of turns) {
        for (const row of turn.rows) {
          if (seen.has(row.id)) continue
          seen.add(row.id)

          if (animate && turn === lastTurn) {
            enteredAt.set(row.id, performance.now())
            entered = true
          }
        }
      }

      if (entered) requestAnimationFrame(() => requestAnimationFrame(() => (entered = false)))
    },
    { flush: "sync", immediate: true },
  )

  provide(rowEntranceKey, (rowId) => {
    const at = enteredAt.get(rowId)

    if (at === undefined) return false

    if (performance.now() - at < ENTER_WINDOW_MS) return true
    enteredAt.delete(rowId)
    return false
  })

  return {
    takeEntered() {
      const value = entered
      entered = false
      return value
    },
  }
}

export function injectRowEntrance() {
  return inject(rowEntranceKey, () => false)
}
