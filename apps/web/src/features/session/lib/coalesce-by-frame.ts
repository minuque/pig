export function coalesceByFrame<T>(publish: (value: T) => void, fallbackMs = 32) {
  let pending: T | undefined
  let hasPending = false
  let windowOpen = false
  let epoch = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let rafId = 0

  function clearTimers() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }

    if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId)
    rafId = 0
  }

  function flush() {
    if (!hasPending) return
    const value = pending
    pending = undefined
    hasPending = false
    publish(value as T)
  }

  function openWindow(currentEpoch: number) {
    let settled = false
    const step = () => {
      if (settled || currentEpoch !== epoch) return
      settled = true
      clearTimers()

      if (!hasPending) {
        windowOpen = false
        return
      }

      flush()

      if (currentEpoch === epoch) openWindow(currentEpoch)
    }

    if (typeof requestAnimationFrame === "function") rafId = requestAnimationFrame(step)
    timer = setTimeout(step, fallbackMs)
  }

  return {
    push(value: T) {
      pending = value
      hasPending = true

      if (windowOpen) return
      windowOpen = true
      const currentEpoch = epoch
      queueMicrotask(() => {
        if (currentEpoch !== epoch) return
        flush()

        if (currentEpoch === epoch) openWindow(currentEpoch)
      })
    },
    cancel() {
      epoch += 1
      pending = undefined
      hasPending = false
      windowOpen = false
      clearTimers()
    },
  }
}
