export function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches
}

const CARRY_TTL_MS = 1500
const FADE_MS = 150
const RISE_PX = 4
const carried = new Map<string, number>()

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

export function durationOf(name: string): number {
  const value = cssVar(name)
  const amount = Number.parseFloat(value)

  if (!amount) return 300
  return value.endsWith("ms") ? amount : amount * 1000
}

function easingOf(name: "--ease-out" | "--ease-in-out"): string {
  return cssVar(name) || "ease-out"
}

export function carry(key: string): void {
  carried.set(key, performance.now())
}

export function arrive(key: string, el: HTMLElement | null | undefined): void {
  const at = carried.get(key)

  carried.delete(key)
  if (!el || at === undefined || performance.now() - at > CARRY_TTL_MS) return

  if (prefersReducedMotion()) return fadeSwap(el)
  el.animate(
    [
      { opacity: 0, transform: `translateY(${RISE_PX}px)` },
      { opacity: 1, transform: "none" },
    ],
    { duration: durationOf("--duration-slow"), easing: easingOf("--ease-out") },
  )
}

export function glide(el: HTMLElement | null | undefined, from: DOMRect | undefined): void {
  if (!el || !from || prefersReducedMotion()) return
  const to = el.getBoundingClientRect()
  const dx = from.left - to.left
  const dy = from.top - to.top

  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
  el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
    duration: durationOf("--duration-slow"),
    easing: easingOf("--ease-out"),
  })
}

export function slideTiming(): KeyframeAnimationOptions {
  return {
    duration: durationOf("--duration-slow"),
    easing: easingOf("--ease-out"),
    fill: "forwards",
  }
}

export function slideX(
  el: HTMLElement,
  from: number,
  to: number,
  timing: KeyframeAnimationOptions,
): Animation {
  return el.animate(
    [{ transform: `translateX(${from}px)` }, { transform: to ? `translateX(${to}px)` : "none" }],
    timing,
  )
}

export function slideEdge(side: "start" | "end") {
  const offscreen = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    return side === "start" ? -rect.right : window.innerWidth - rect.left
  }
  const run = (el: Element, done: () => void, open: boolean) => {
    if (!(el instanceof HTMLElement) || prefersReducedMotion()) return done()
    const edge = offscreen(el)

    slideX(el, open ? edge : 0, open ? 0 : edge, slideTiming()).finished.then(done, done)
  }

  return {
    onEnter: (el: Element, done: () => void) => run(el, done, true),
    onLeave: (el: Element, done: () => void) => run(el, done, false),
  }
}

export function fadeSwap(el: HTMLElement | null | undefined): void {
  el?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" })
}
