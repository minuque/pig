import { nextTick, shallowRef, watch, type Ref } from "vue"
import type { ResizableController } from "@ui-sdk/vue/resizable"
import { prefersReducedMotion, slideTiming, slideX } from "@utils/motion.js"

export interface PanelSlideParts {
  panel: HTMLElement
  content: HTMLElement
}

export interface PanelSlideOptions {
  controller: ResizableController
  id: string
  open: Readonly<Ref<boolean>>
  setOpen(open: boolean): void
  parts(): PanelSlideParts | undefined
  minWidth: number
  disabled?: Readonly<Ref<boolean>>
  onExpand?(): void
  onCommit?(layout: number[]): void
}

export function usePanelSlide(options: PanelSlideOptions) {
  const { controller, id } = options
  const sliding = shallowRef(false)
  let slides: Animation[] = []
  let wasCollapsed = !options.open.value
  let toggling = false

  function stopSlide() {
    for (const animation of slides) animation.cancel()
    slides = []
  }

  function slide(open: boolean, width: number, contentFrom: number, panelFrom: number) {
    const parts = options.parts()

    if (!parts || prefersReducedMotion()) return
    const { panel, content } = parts
    const timing = slideTiming()

    stopSlide()
    sliding.value = true
    panel.style.setProperty("min-inline-size", `${width}px`)
    const animations = [
      slideX(content, contentFrom, 0, timing),
      slideX(panel, panelFrom, open ? 0 : -width, timing),
    ]

    slides = animations
    Promise.all(animations.map((animation) => animation.finished)).then(
      () => {
        sliding.value = false
        panel.style.removeProperty("min-inline-size")
        stopSlide()
      },
      () => {},
    )
  }

  function measure() {
    const parts = options.parts()

    return parts
      ? {
          panel: parts.panel.getBoundingClientRect(),
          content: parts.content.getBoundingClientRect(),
        }
      : undefined
  }

  watch(
    [options.open, () => options.disabled?.value ?? false],
    async ([open, disabled], [wasOpen, wasDisabled]) => {
      if (open === wasOpen || controller.isCollapsed(id) === !open) return
      const before = !disabled && !wasDisabled ? measure() : undefined

      stopSlide()
      wasCollapsed = !open
      toggling = true
      if (open) {
        controller.expand(id)
        options.onExpand?.()
      } else {
        controller.collapse(id)
      }
      toggling = false

      if (!before) return
      await nextTick()
      const after = measure()

      if (!after) return
      const width = open ? after.panel.width : before.panel.width
      slide(
        open,
        width,
        before.content.left - after.content.left,
        before.panel.left - after.panel.left,
      )
    },
  )

  function onLayoutChange() {
    const collapsed = controller.isCollapsed(id)
    const min = options.minWidth

    if (collapsed !== wasCollapsed && !options.disabled?.value)
      slide(!collapsed, min, collapsed ? min : -min, collapsed ? 0 : -min)
    wasCollapsed = collapsed
  }

  function onLayoutCommit(layout: number[]) {
    if (options.disabled?.value || toggling) return

    if (controller.isCollapsed(id)) {
      if (options.open.value) options.setOpen(false)
      return
    }

    if (!options.open.value) options.setOpen(true)
    options.onCommit?.(layout)
  }

  return { sliding, onLayoutChange, onLayoutCommit }
}
