import { nextTick, watch, type Ref, type WatchSource } from "vue"
import { durationOf, prefersReducedMotion } from "@utils/motion.js"

export function useComposerDock(
  bar: Readonly<Ref<HTMLElement | null>>,
  hero: WatchSource<boolean>,
): void {
  let glide: Animation | undefined

  watch(hero, () => {
    const el = bar.value

    if (!el || prefersReducedMotion()) return
    const from = el.getBoundingClientRect().bottom

    void nextTick(() => {
      glide?.cancel()
      const dy = from - el.getBoundingClientRect().bottom

      if (Math.abs(dy) < 1) return
      glide = el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
        duration: durationOf("--duration-slow"),
        easing: getComputedStyle(el).getPropertyValue("--ease-out").trim() || "ease-out",
      })
    })
  })
}
