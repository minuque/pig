import { computed, nextTick, shallowRef, watch, type Ref } from "vue"
import { useMutationObserver } from "@vueuse/core"
import type { ResizableController } from "@ui-sdk/vue/resizable"
import { durationOf, easingOf, prefersReducedMotion } from "@utils/motion.js"

export interface PanelSlideParts {
  panel: HTMLElement
  inner: HTMLElement
  content: HTMLElement
}

export interface PanelSlideOptions {
  controller: ResizableController
  id: string
  open: Readonly<Ref<boolean>>
  setOpen(open: boolean): void
  parts(): PanelSlideParts | undefined
  disabled?: Readonly<Ref<boolean>>
  onExpand?(): void
  onCommit?(layout: number[]): void
}

function targetWidth(controller: ResizableController, panel: HTMLElement): number {
  const group = panel.parentElement

  if (!group) return 0
  const panels = [...group.children].filter((el) => el.matches('[data-slot="resizable-panel"]'))
  const percent = controller.getLayout()[panels.indexOf(panel)] ?? 0
  return (percent / 100) * group.clientWidth
}

export function usePanelSlide(options: PanelSlideOptions) {
  const { controller, id } = options
  const animating = shallowRef(false)
  let toggling = false
  let settle: (() => void) | undefined

  function animate(parts: PanelSlideParts) {
    const duration = durationOf("--duration-slow")
    const transition = `flex-basis ${duration}ms ${easingOf("--ease-out")}`

    settle?.()
    animating.value = true
    parts.panel.style.transition = transition
    parts.content.style.transition = transition

    const timer = setTimeout(() => settle?.(), duration + 50)

    settle = () => {
      clearTimeout(timer)
      parts.panel.style.removeProperty("transition")
      parts.content.style.removeProperty("transition")
      parts.inner.style.removeProperty("min-inline-size")
      animating.value = false
      settle = undefined
    }
  }

  watch(
    [options.open, () => options.disabled?.value ?? false],
    async ([open, disabled], [wasOpen, wasDisabled]) => {
      if (open === wasOpen || controller.isCollapsed(id) === !open) return
      const parts =
        !disabled && !wasDisabled && !prefersReducedMotion() ? options.parts() : undefined

      if (parts) {
        animate(parts)
        if (!open)
          parts.inner.style.minInlineSize = `${parts.panel.getBoundingClientRect().width}px`
      }
      toggling = true
      if (open) {
        controller.expand(id)
        options.onExpand?.()
      } else {
        controller.collapse(id)
      }
      toggling = false

      if (!parts || !open) return
      await nextTick()
      parts.inner.style.minInlineSize = `${targetWidth(controller, parts.panel)}px`
    },
  )

  function onLayoutCommit(layout: number[]) {
    if (options.disabled?.value || toggling) return

    if (controller.isCollapsed(id)) {
      if (options.open.value) options.setOpen(false)
      return
    }

    if (!options.open.value) options.setOpen(true)
    options.onCommit?.(layout)
  }

  const dragging = shallowRef(false)

  useMutationObserver(
    () => options.parts()?.panel.parentElement,
    (records) => {
      const group = records[0]?.target

      if (group instanceof HTMLElement) dragging.value = group.hasAttribute("data-dragging")
    },
    { attributes: true, attributeFilter: ["data-dragging"] },
  )

  return { resizing: computed(() => dragging.value || animating.value), onLayoutCommit }
}
