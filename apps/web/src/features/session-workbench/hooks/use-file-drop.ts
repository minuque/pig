import { useEventListener } from "@vueuse/core"
import { ref } from "vue"

function looksLikeFileDrag(event: DragEvent): boolean {
  const data = event.dataTransfer

  if (!data) return false
  const types = Array.from(data.types)

  if (types.includes("Files") || types.includes("application/x-moz-file")) return true

  if (Array.from(data.items).some((item) => item.kind === "file")) return true
  // 外部：Windows 资源管理器在进入窗口前 types 经常是空的
  return types.length === 0
}

function claimFileDrag(event: DragEvent, enabled: boolean): boolean {
  if (!looksLikeFileDrag(event)) return false
  event.preventDefault()

  if (event.dataTransfer) event.dataTransfer.dropEffect = enabled ? "copy" : "none"
  return enabled
}

// 外部：dragleave 在子元素之间穿梭时也会触发
function stillInside(event: DragEvent): boolean {
  const node = event.currentTarget

  if (!(node instanceof HTMLElement)) return false
  const to = event.relatedTarget

  if (to instanceof Node && node.contains(to)) return true

  if (to) return false
  const box = node.getBoundingClientRect()
  const x = event.clientX
  const y = event.clientY
  return x > box.left && x < box.right && y > box.top && y < box.bottom
}

export function useFileDrop(
  addDropped: (data: DataTransfer | null) => void,
  enabled: () => boolean = () => true,
) {
  const dropActive = ref(false)

  function onDragEnter(event: DragEvent) {
    if (!claimFileDrag(event, enabled())) return
    dropActive.value = true
  }

  function onDragOver(event: DragEvent) {
    if (!claimFileDrag(event, enabled())) return
    dropActive.value = true
  }

  function onDragLeave(event: DragEvent) {
    if (stillInside(event)) return
    dropActive.value = false
  }

  function onDrop(event: DragEvent) {
    dropActive.value = false
    event.preventDefault()

    if (enabled()) addDropped(event.dataTransfer)
  }

  function onWindowFileDrag(event: DragEvent) {
    claimFileDrag(event, enabled())
  }

  function onWindowFileDrop(event: DragEvent) {
    if (!looksLikeFileDrag(event)) return
    event.preventDefault()
    dropActive.value = false
  }

  useEventListener(window, "dragenter", onWindowFileDrag, { capture: true })

  useEventListener(window, "dragover", onWindowFileDrag, { capture: true })

  useEventListener(window, "drop", onWindowFileDrop, { capture: true })

  useEventListener(window, "dragend", () => {
    dropActive.value = false
  })
  return { dropActive, onDragEnter, onDragOver, onDragLeave, onDrop }
}
