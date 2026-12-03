import { inject, onBeforeUnmount, provide, watch, type InjectionKey, type Ref } from "vue"

const HIDE_DELAY_MS = 300
const MAX_MOUNTED_TURNS = 30
const PAUSE_TRIM_DELAY_MS = 150

export interface TurnVisibilityTarget {
  isPinned: () => boolean
  isShown: () => boolean
  onEnter: () => void
  readHideHeight: () => { skip: boolean; height?: number }
  commitHide: (height?: number) => void
  saveHeight: (height: number) => void
}

export interface TurnVisibilityController {
  observe: (el: Element, target: TurnVisibilityTarget) => void
  unobserve: (el: Element) => void
  isIntersecting: (el: Element) => boolean
  cancelHide: (el: Element) => void
  scheduleHide: (el: Element) => void
  pause: () => void
  resume: () => void
}

const turnVisibilityKey: InjectionKey<TurnVisibilityController> = Symbol("turn-visibility")

export function provideTurnVisibility(
  viewport: Readonly<Ref<HTMLElement | null>>,
): TurnVisibilityController {
  const targets = new Map<Element, TurnVisibilityTarget>()
  const intersecting = new Set<Element>()
  const showQueue = new Set<Element>()
  const hideDeadlines = new Map<Element, number>()
  let observer: IntersectionObserver | undefined
  let showRaf = 0
  let hideTimer: ReturnType<typeof setTimeout> | undefined
  let hideRaf = 0
  let trimTimer: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  let paused = false

  function clearTrimTimer() {
    if (trimTimer !== undefined) {
      clearTimeout(trimTimer)
      trimTimer = undefined
    }
  }

  function stopShowLoop() {
    if (!showRaf) return
    cancelAnimationFrame(showRaf)
    showRaf = 0
  }

  function countShown(): number {
    let count = 0

    for (const target of targets.values()) {
      if (target.isShown()) count += 1
    }

    return count
  }

  function stepShow() {
    showRaf = 0

    if (disposed || paused || showQueue.size === 0) return

    if (showQueue.size === 1) {
      const [el] = showQueue
      showQueue.delete(el!)
      const target = targets.get(el!)

      if (target && !target.isShown() && (intersecting.has(el!) || target.isPinned()))
        target.onEnter()
      if (hideDeadlines.size > 0 && !hideTimer && !hideRaf && countShown() > MAX_MOUNTED_TURNS)
        scheduleNextHide()
      return
    }

    const root = viewport.value
    const rootRect = root?.getBoundingClientRect()
    const visibleTargets: TurnVisibilityTarget[] = []
    let nextOffscreen: TurnVisibilityTarget | undefined

    for (const el of showQueue) {
      const target = targets.get(el)

      if (!target || target.isShown() || (!intersecting.has(el) && !target.isPinned())) {
        showQueue.delete(el)
        continue
      }

      if (rootRect) {
        const rect = el.getBoundingClientRect()

        if (rect.bottom > rootRect.top && rect.top < rootRect.bottom) {
          showQueue.delete(el)
          visibleTargets.push(target)
          continue
        }
      }

      if (!nextOffscreen) {
        showQueue.delete(el)
        nextOffscreen = target
      }
    }

    if (visibleTargets.length > 0) {
      for (const target of visibleTargets) target.onEnter()
    } else if (nextOffscreen) {
      nextOffscreen.onEnter()
    }

    if (showQueue.size > 0) scheduleShowLoop()

    if (hideDeadlines.size > 0 && !hideTimer && !hideRaf && countShown() > MAX_MOUNTED_TURNS)
      scheduleNextHide()
  }

  function scheduleShowLoop() {
    if (showRaf || disposed || paused) return
    showRaf = requestAnimationFrame(stepShow)
  }

  function clearHideTimers() {
    if (hideTimer) {
      clearTimeout(hideTimer)
      hideTimer = undefined
    }

    if (hideRaf) {
      cancelAnimationFrame(hideRaf)
      hideRaf = 0
    }
  }

  function scheduleNextHide(now = performance.now()) {
    clearHideTimers()

    if (disposed || paused || hideDeadlines.size === 0) return
    let earliest = Number.POSITIVE_INFINITY

    for (const deadline of hideDeadlines.values()) {
      if (deadline < earliest) earliest = deadline
    }

    if (earliest <= now) {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        hideTimer = setTimeout(flushHides, 16)
      } else {
        hideRaf = requestAnimationFrame(() => flushHides())
      }

      return
    }

    hideTimer = setTimeout(flushHides, earliest - now)
  }

  function flushHides() {
    hideTimer = undefined
    hideRaf = 0

    if (disposed || paused) return
    const now = performance.now()

    for (const [el, deadline] of hideDeadlines) {
      if (deadline > now) continue
      const target = targets.get(el)

      if (!target || intersecting.has(el) || target.isPinned() || !target.isShown())
        hideDeadlines.delete(el)
    }

    if (countShown() <= MAX_MOUNTED_TURNS) return

    for (const [el, deadline] of hideDeadlines) {
      if (deadline > now) continue
      hideDeadlines.delete(el)
      const target = targets.get(el)

      if (!target || intersecting.has(el) || target.isPinned() || !target.isShown()) continue
      const result = target.readHideHeight()

      if (!result.skip) {
        target.commitHide(result.height)
        break
      }
    }

    if (countShown() > MAX_MOUNTED_TURNS) scheduleNextHide(now)
  }

  function cancelHide(el: Element) {
    if (!hideDeadlines.delete(el)) return

    if (hideTimer || hideRaf) {
      if (countShown() > MAX_MOUNTED_TURNS) scheduleNextHide()
      else clearHideTimers()
    }
  }

  function scheduleHide(el: Element) {
    if (paused || disposed) return
    const target = targets.get(el)

    if (!target || target.isPinned() || !target.isShown() || hideDeadlines.has(el)) return
    hideDeadlines.set(el, performance.now() + HIDE_DELAY_MS)

    if (!hideTimer && !hideRaf && countShown() > MAX_MOUNTED_TURNS) scheduleNextHide()
  }

  function handleEntries(entries: IntersectionObserverEntry[]) {
    if (paused || disposed) return
    let rootRect: DOMRect | null | undefined

    for (const entry of entries) {
      const el = entry.target
      const target = targets.get(el)

      if (!target) continue

      if (entry.isIntersecting) {
        intersecting.add(el)
        cancelHide(el)

        if (target.isShown()) continue
        if (rootRect === undefined) rootRect = viewport.value?.getBoundingClientRect() ?? null
        const inViewport = rootRect
          ? entry.boundingClientRect.bottom > rootRect.top &&
            entry.boundingClientRect.top < rootRect.bottom
          : true

        if (
          inViewport ||
          target.isPinned() ||
          (typeof document !== "undefined" && document.visibilityState === "hidden")
        ) {
          showQueue.delete(el)
          target.onEnter()
        } else {
          showQueue.add(el)
          scheduleShowLoop()
        }

        continue
      }

      const entryTarget = targets.get(el)
      if (entryTarget?.isShown() && entry.boundingClientRect.height > 0) {
        entryTarget.saveHeight(Math.round(entry.boundingClientRect.height))
      }
      intersecting.delete(el)
      showQueue.delete(el)
      scheduleHide(el)
    }

    if (hideDeadlines.size > 0 && !hideTimer && !hideRaf && countShown() > MAX_MOUNTED_TURNS)
      scheduleNextHide()
  }

  function attachObserver(root: HTMLElement | null) {
    observer?.disconnect()
    observer = undefined

    if (disposed || paused || !root || typeof IntersectionObserver === "undefined") return
    observer = new IntersectionObserver(handleEntries, { root, rootMargin: "120% 0px" })

    for (const el of targets.keys()) observer.observe(el)
  }

  watch(viewport, attachObserver, { flush: "post", immediate: true })

  function pause() {
    if (paused) return
    paused = true
    const keep = new Set(intersecting)
    observer?.disconnect()
    observer = undefined
    stopShowLoop()
    clearHideTimers()
    clearTrimTimer()
    intersecting.clear()
    showQueue.clear()
    hideDeadlines.clear()
    trimTimer = setTimeout(() => {
      trimTimer = undefined
      if (disposed || !paused) return
      for (const [el, target] of targets) {
        if (!keep.has(el) && !target.isPinned() && target.isShown()) {
          target.commitHide()
        }
      }
    }, PAUSE_TRIM_DELAY_MS)
  }

  function resume() {
    if (disposed || !paused) return
    paused = false
    clearTrimTimer()
    attachObserver(viewport.value)
  }

  onBeforeUnmount(() => {
    disposed = true
    observer?.disconnect()
    observer = undefined
    stopShowLoop()
    clearHideTimers()
    clearTrimTimer()
    targets.clear()
    intersecting.clear()
    showQueue.clear()
    hideDeadlines.clear()
  })

  const controller: TurnVisibilityController = {
    observe(el, target) {
      targets.set(el, target)
      observer?.observe(el)
    },
    unobserve(el) {
      observer?.unobserve(el)
      targets.delete(el)
      intersecting.delete(el)
      showQueue.delete(el)
      cancelHide(el)
    },
    isIntersecting(el) {
      return intersecting.has(el)
    },
    cancelHide,
    scheduleHide,
    pause,
    resume,
  }

  provide(turnVisibilityKey, controller)
  return controller
}

export function injectTurnVisibility(): TurnVisibilityController | undefined {
  return inject(turnVisibilityKey, undefined)
}
