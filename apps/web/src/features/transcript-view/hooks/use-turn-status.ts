import {
  computed,
  inject,
  onBeforeUnmount,
  provide,
  shallowRef,
  watch,
  type InjectionKey,
  type Ref,
} from "vue"
import { useIntervalFn } from "@vueuse/core"
import type { SessionPhase } from "@/types/common-type.js"
import { formatElapsed } from "@utils/time.js"
import {
  createActivityLabelDisplay,
  liveToolRow,
  turnActivity,
  type TurnActivity,
} from "@features/transcript-view/lib/transcript-activity.js"
import type { TimelineRow } from "@features/transcript-view/type.js"

export type TurnStatus = TurnActivity & {
  rowId: string
  elapsed: string
  tokens: number | null
}

const turnStatusKey: InjectionKey<Readonly<Ref<TurnStatus | null>>> = Symbol("turn-status")

export function useTurnStatus(
  source: () => {
    rows: readonly TimelineRow[]
    phase: SessionPhase | undefined
    sending: boolean
    stopping: boolean
    startedAt: number | undefined
    outputTokens: number | null
  },
) {
  const input = computed(source)
  const busy = computed(
    () => input.value.stopping || input.value.sending || (input.value.phase ?? "idle") !== "idle",
  )
  const now = shallowRef(Date.now())
  const clock = useIntervalFn(
    () => {
      now.value = Date.now()
    },
    1000,
    { immediate: false },
  )
  const busySince = shallowRef<number>()

  watch(
    busy,
    (isBusy) => {
      now.value = Date.now()
      busySince.value = isBusy ? (busySince.value ?? now.value) : undefined

      if (isBusy) clock.resume()
      else clock.pause()
    },
    { flush: "sync", immediate: true },
  )

  const startedAt = computed(() => input.value.startedAt ?? busySince.value)
  const elapsedMs = computed(() =>
    busy.value && startedAt.value !== undefined ? Math.max(0, now.value - startedAt.value) : 0,
  )
  const activity = computed(() =>
    turnActivity({
      rows: input.value.rows,
      phase: input.value.phase,
      sending: input.value.sending,
      stopping: input.value.stopping,
      elapsedSeconds: Math.floor(elapsedMs.value / 1000),
      now: now.value,
    }),
  )
  const latestByLabel = new Map<string, TurnActivity>()
  const labelDisplay = createActivityLabelDisplay({})
  const displayed = shallowRef("")
  const unsubscribe = labelDisplay.subscribe(() => {
    displayed.value = labelDisplay.displayed()
  })

  watch(
    activity,
    (next) => {
      if (next) latestByLabel.set(next.label, next)
      labelDisplay.update(next?.label ?? "", busy.value)
      displayed.value = labelDisplay.displayed()

      for (const label of latestByLabel.keys())
        if (label !== displayed.value && label !== next?.label) latestByLabel.delete(label)
    },
    { flush: "sync", immediate: true },
  )

  onBeforeUnmount(() => {
    unsubscribe()
    labelDisplay.destroy()
  })

  const status = computed<TurnStatus | null>(() => {
    const row = liveToolRow(input.value.rows)
    const shown = latestByLabel.get(displayed.value)

    if (!row || !shown) return null
    return {
      ...shown,
      rowId: row.id,
      elapsed: formatElapsed(elapsedMs.value, { showMs: false }),
      tokens: input.value.outputTokens,
    }
  })

  provide(turnStatusKey, status)
}

export function injectTurnStatus(rowId: () => string) {
  const status = inject(turnStatusKey, null)
  return computed(() => (status?.value?.rowId === rowId() ? status.value : null))
}
