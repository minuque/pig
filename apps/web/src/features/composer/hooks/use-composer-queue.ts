import { computed, shallowRef, type ComputedRef, type ShallowRef } from "vue"
import type { ComposerAttachment, ComposerAttachmentBatch } from "@/types/attachment-type.js"
import type { QueueDraftPatch } from "@features/composer/type.js"
import {
  useSessionBuckets,
  type SharedBuckets,
} from "@features/composer/hooks/use-session-buckets.js"

export interface QueuedPrompt {
  id: string
  text: string
  attachments: ComposerAttachmentBatch | undefined
  attachmentsPreview: ComposerAttachment[]
  createdAt: number
}

export interface ComposerQueueApi {
  items: ComputedRef<QueuedPrompt[]>
  enqueue(text: string, attachments?: ComposerAttachmentBatch, preview?: ComposerAttachment[]): void
  insertAt(item: QueuedPrompt, index: number): void
  update(patch: QueueDraftPatch): void
  remove(id: string): void
  reorder(id: string, toIndex: number): void
  shift(): QueuedPrompt | undefined
  shiftFor(sessionId: string): QueuedPrompt | undefined
  unshiftFor(sessionId: string, item: QueuedPrompt): void
  sizeFor(sessionId: string): number
  setKey(sessionId: string | undefined): void
  handOff(sessionId: string): void
}

export function useComposerQueue(store?: SharedBuckets): ComposerQueueApi {
  const buckets = useSessionBuckets<ShallowRef<QueuedPrompt[]>>(
    () => shallowRef([]),
    undefined,
    "queue",
    store,
    (list) => list.value.length === 0,
  )
  const bucket = buckets.current
  const items = computed(() => bucket().value)

  function enqueue(
    text: string,
    attachments?: ComposerAttachmentBatch,
    preview?: ComposerAttachment[],
  ) {
    const normalized = text.trim()

    if (!normalized && !attachments) return
    const current = bucket().value

    bucket().value = [
      ...current,
      {
        id: crypto.randomUUID(),
        text: normalized,
        attachments,
        attachmentsPreview: preview ?? [],
        createdAt: Date.now(),
      },
    ]
  }

  function insertAt(item: QueuedPrompt, index: number) {
    const current = bucket().value

    if (current.some((entry) => entry.id === item.id)) return
    const next = [...current]
    const at = Math.max(0, Math.min(next.length, index))

    next.splice(at, 0, item)
    bucket().value = next
  }

  function update(patch: QueueDraftPatch) {
    const normalized = patch.text.trim()
    const current = bucket().value

    if (!normalized || !current.some((item) => item.id === patch.id)) return

    bucket().value = current.map((item) =>
      item.id === patch.id ? { ...item, text: normalized } : item,
    )
  }

  function remove(id: string) {
    const current = bucket().value

    if (!current.some((item) => item.id === id)) return
    bucket().value = current.filter((item) => item.id !== id)
  }

  function reorder(id: string, toIndex: number) {
    const current = bucket().value
    const index = current.findIndex((item) => item.id === id)
    const item = current[index]

    if (index < 0 || !item) return

    const target = Math.max(0, Math.min(current.length - 1, toIndex))

    if (target === index) return

    const moved = [...current]

    moved.splice(index, 1)
    moved.splice(target, 0, item)
    bucket().value = moved
  }

  function shift(): QueuedPrompt | undefined {
    return shiftFrom(bucket())
  }

  function shiftFrom(list: ShallowRef<QueuedPrompt[]>): QueuedPrompt | undefined {
    const head = list.value[0]

    if (!head) return undefined
    list.value = list.value.slice(1)
    return head
  }

  function shiftFor(sessionId: string): QueuedPrompt | undefined {
    const list = buckets.peek(sessionId)
    return list ? shiftFrom(list) : undefined
  }

  function unshiftFor(sessionId: string, item: QueuedPrompt) {
    const list = buckets.forKey(sessionId)

    list.value = [item, ...list.value]
  }

  function sizeFor(sessionId: string): number {
    return buckets.peek(sessionId)?.value.length ?? 0
  }

  return {
    items,
    enqueue,
    insertAt,
    update,
    remove,
    reorder,
    shift,
    shiftFor,
    unshiftFor,
    sizeFor,
    setKey: buckets.setKey,
    handOff: buckets.handOff,
  }
}
