import { shallowRef } from "vue"

export type GuardedAction = { kind: "close" | "install"; run: () => void }

const running = shallowRef(false)
const pending = shallowRef<GuardedAction>()

export function setGuardRunning(value: boolean): void {
  running.value = value
}

export function confirmIfRunning(action: GuardedAction): void {
  if (running.value) pending.value = action
  else action.run()
}

export function useCloseGuardState() {
  return { pending }
}
