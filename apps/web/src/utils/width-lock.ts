export function lockWidth(el: HTMLElement | null | undefined, align?: "center"): () => void {
  if (!el) return () => {}
  el.style.inlineSize = `${el.getBoundingClientRect().width}px`
  if (align) el.style.alignSelf = align

  return () => {
    el.style.removeProperty("inline-size")
    el.style.removeProperty("align-self")
  }
}
