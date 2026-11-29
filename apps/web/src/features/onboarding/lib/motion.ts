const TRAVEL = "cubic-bezier(0.32, 0.72, 0, 1)"
const ARC_SAMPLES = 18
const MORPH_DURATION = 780

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

function onScreen(element: Element | null | undefined): element is HTMLElement | SVGElement {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return false

  if (typeof element.animate !== "function") return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

type Flight = { anchor?: "center" | "start"; scale?: number; duration?: number }

function settled(animation: Animation, duration: number): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, duration + 250)
    animation.finished.then(finish, finish)
  })
}

function throwGhost(
  ghost: HTMLElement,
  from: DOMRect,
  target: HTMLElement | SVGElement,
  host: HTMLElement,
  flight: Flight,
): Promise<void> {
  const to = target.getBoundingClientRect()
  const anchor = flight.anchor ?? "center"
  const scale = flight.scale ?? to.height / from.height
  const startX = anchor === "center" ? from.left + from.width / 2 : from.left
  const endX = anchor === "center" ? to.left + to.width / 2 : to.left
  const dx = endX - startX
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const lift = Math.min(140, Math.hypot(dx, dy) * 0.3)
  const controlX = dx / 2
  const controlY = dy / 2 - lift

  Object.assign(ghost.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    transformOrigin: anchor === "center" ? "50% 50%" : "0 50%",
  })
  ghost.classList.add("onboarding-flyer")
  ghost.setAttribute("aria-hidden", "true")
  host.append(ghost)

  const frames: Keyframe[] = []

  for (let step = 0; step <= ARC_SAMPLES; step += 1) {
    const t = step / ARC_SAMPLES
    const x = 2 * (1 - t) * t * controlX + t * t * dx
    const y = 2 * (1 - t) * t * controlY + t * t * dy
    const s = 1 + (scale - 1) * t + Math.sin(Math.PI * t) * 0.08
    frames.push({ offset: t, transform: `translate(${x}px, ${y}px) scale(${s})` })
  }

  const duration = flight.duration ?? 760
  const animation = ghost.animate(frames, { duration, easing: TRAVEL, fill: "forwards" })
  return settled(animation, duration).then(() => {
    window.setTimeout(() => ghost.remove(), 34)
  })
}

export function fly(
  source: Element | null | undefined,
  target: Element | null | undefined,
  host: HTMLElement | null | undefined,
  flight: Flight = {},
): Promise<void> {
  if (!host || !onScreen(source) || !onScreen(target) || prefersReducedMotion())
    return Promise.resolve()
  const ghost = document.createElement("div")
  ghost.append(source.cloneNode(true))
  return throwGhost(ghost, source.getBoundingClientRect(), target, host, flight)
}

export function flyText(
  text: string,
  field: HTMLInputElement | null | undefined,
  target: Element | null | undefined,
  host: HTMLElement | null | undefined,
): Promise<void> {
  if (!text || !host || !onScreen(field) || !onScreen(target) || prefersReducedMotion())
    return Promise.resolve()
  const fieldStyle = getComputedStyle(field)
  const box = field.getBoundingClientRect()
  const inset =
    Number.parseFloat(fieldStyle.paddingLeft) + Number.parseFloat(fieldStyle.borderLeftWidth)
  const fontSize = Number.parseFloat(fieldStyle.fontSize)
  const from = new DOMRect(box.left + inset, box.top, box.width - inset * 2, box.height)
  const ghost = document.createElement("div")
  ghost.textContent = text
  ghost.classList.add("onboarding-flyer-text")
  Object.assign(ghost.style, {
    font: fieldStyle.font,
    letterSpacing: fieldStyle.letterSpacing,
    lineHeight: `${box.height}px`,
    color: fieldStyle.color,
  })
  return throwGhost(ghost, from, target, host, {
    anchor: "start",
    scale: Number.parseFloat(getComputedStyle(target).fontSize) / fontSize,
    duration: 700,
  })
}

export function catchIn(target: Element | null | undefined): void {
  if (!onScreen(target) || prefersReducedMotion()) return
  const ink = getComputedStyle(target).color
  target.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.07)", offset: 0.28 },
      { transform: "scale(0.985)", offset: 0.62 },
      { transform: "scale(1)" },
    ],
    { duration: 520, easing: "ease-out" },
  )
  target.animate(
    [
      { boxShadow: `0 0 0 0 color-mix(in srgb, ${ink} 34%, transparent)` },
      { boxShadow: `0 0 0 0.7em color-mix(in srgb, ${ink} 0%, transparent)` },
    ],
    { duration: 700, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  )
}

const COUNTERPARTS = {
  window: ".shell",
  rail: ".sidebar",
  "sidebar-toggle": ".nav-titlebar .nav-btn",
  "new-chat": ".nav-primary",
  filter: '.nav-tool[aria-label="按项目筛选会话"]',
  "add-project": '.nav-tool[aria-label="添加目录"]',
  search: '.nav-tool[aria-label="搜索"]',
  session: ".session-row .session-card",
  profile: ".footer-profile",
  settings: ".footer-btn",
  topbar: ".workbench-header",
  composer: ".composer-card",
  model: ".composer-card .selector",
  send: ".composer-card .send",
} as const
type Part = keyof typeof COUNTERPARTS

const ANCHORS = {
  window: "corner",
  rail: "corner",
  "sidebar-toggle": "center",
  "new-chat": "text",
  filter: "center",
  "add-project": "center",
  search: "center",
  session: "text",
  profile: "text",
  settings: "center",
  topbar: "text",
  composer: "bottom",
  model: "text",
  send: "center",
} as const satisfies Record<Part, "corner" | "bottom" | "center" | "text">

const LEAVING = {
  bar: ".onboarding-bar",
  question: ".onboarding-step",
  thread: ".onboarding-preview .pv-thread",
} as const

type Measure = { width: number; height: number; font: number; x: number; y: number }

function textAnchor(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const line = range.getClientRects()[0]

    if (line && line.width > 0) {
      const font = Number.parseFloat(getComputedStyle(node.parentElement ?? element).fontSize)
      return { x: line.left, y: line.top + line.height / 2, font }
    }
  }

  return undefined
}

function measure(element: HTMLElement | SVGElement, part: Part): Measure {
  const box = element.getBoundingClientRect()
  const anchor = ANCHORS[part]
  const font = Number.parseFloat(getComputedStyle(element).fontSize)
  const at = (x: number, y: number) => ({ width: box.width, height: box.height, font, x, y })

  if (anchor === "corner") return at(0, 0)

  if (anchor === "bottom") return at(0, box.height)

  if (anchor === "center") return at(box.width / 2, box.height / 2)
  const point = textAnchor(element)

  if (!point) return at(0, 0)
  return { ...at(point.x - box.left, point.y - box.top), font: point.font }
}

export function morphInto(
  layer: Element | null | undefined,
  leave: () => Promise<void>,
): Promise<void> | undefined {
  const preview = layer?.querySelector(".onboarding-preview")

  if (
    !layer ||
    !preview ||
    !onScreen(preview.querySelector(".pv-window")) ||
    prefersReducedMotion() ||
    typeof document.startViewTransition !== "function"
  )
    return undefined
  const root = document.documentElement
  const named: (HTMLElement | SVGElement)[] = []
  const name = (element: HTMLElement | SVGElement, part: string) => {
    element.style.viewTransitionName = `onboarding-${part}`
    named.push(element)
  }

  for (const [part, selector] of Object.entries(LEAVING)) {
    const element = layer.querySelector(selector)

    if (onScreen(element)) name(element, part)
  }

  const from = new Map<Part, Measure>()
  const to = new Map<Part, Measure>()

  for (const part of Object.keys(COUNTERPARTS) as Part[]) {
    const element = preview.querySelector(`[data-morph="${part}"]`)

    if (!onScreen(element)) continue
    name(element, part)
    from.set(part, measure(element, part))
  }

  root.dataset.onboardingMorph = ""
  const transition = document.startViewTransition(async () => {
    await leave()

    for (const part of from.keys()) {
      const element = document.querySelector(COUNTERPARTS[part])

      if (!onScreen(element)) continue
      name(element, part)
      to.set(part, measure(element, part))
    }
  })
  void transition.ready.then(
    () => {
      const timing = { duration: MORPH_DURATION, easing: TRAVEL, fill: "both" } as const
      const move = (pseudo: string, transforms: [string, string]) =>
        root.animate({ transform: transforms }, { ...timing, pseudoElement: pseudo })

      for (const [part, a] of from) {
        const b = to.get(part)

        if (!b) continue
        const k = b.font / a.font
        const pseudo = (side: "old" | "new") => `::view-transition-${side}(onboarding-${part})`

        if (part === "window") {
          root.animate(
            {
              borderRadius: [
                getComputedStyle(preview.querySelector(".pv-window")!).borderRadius,
                "0px",
              ],
            },
            { ...timing, pseudoElement: `::view-transition-group(onboarding-${part})` },
          )
        } else {
          move(pseudo("old"), [
            "translate(0, 0) scale(1)",
            `translate(${b.x - a.x * k}px, ${b.y - a.y * k}px) scale(${k})`,
          ])
        }

        move(pseudo("new"), [
          `translate(${a.x - b.x / k}px, ${a.y - b.y / k}px) scale(${1 / k})`,
          "translate(0, 0) scale(1)",
        ])
      }
    },
    () => undefined,
  )
  const clear = () => {
    for (const element of named) element.style.removeProperty("view-transition-name")
    delete root.dataset.onboardingMorph
  }

  return transition.finished.then(clear, clear)
}

export function revealTheme(origin: { x: number; y: number }, apply: () => Promise<void>) {
  const root = document.documentElement

  if (typeof document.startViewTransition !== "function" || prefersReducedMotion()) {
    void apply()
    return
  }

  const width = window.innerWidth
  const height = window.innerHeight
  const radius = Math.hypot(
    Math.max(origin.x, width - origin.x),
    Math.max(origin.y, height - origin.y),
  )
  root.style.setProperty("--theme-reveal-x", `${(origin.x / width) * 100}%`)
  root.style.setProperty("--theme-reveal-y", `${(origin.y / height) * 100}%`)
  root.style.setProperty(
    "--theme-reveal-r",
    `${(radius / (Math.hypot(width, height) / Math.SQRT2)) * 100}%`,
  )
  root.dataset.themeReveal = ""
  const transition = document.startViewTransition(apply)
  void transition.finished.finally(() => {
    delete root.dataset.themeReveal
    root.style.removeProperty("--theme-reveal-x")
    root.style.removeProperty("--theme-reveal-y")
    root.style.removeProperty("--theme-reveal-r")
  })
}
