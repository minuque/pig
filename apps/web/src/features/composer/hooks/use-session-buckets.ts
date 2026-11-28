import { getCurrentInstance, inject, onUnmounted, provide, ref, type InjectionKey } from "vue"

type BucketName = "queue" | "attachments" | "draft"

export type SharedBuckets = Map<BucketName, Map<string, unknown>>

const MAX_BUCKETS = 64
const sharedKey: InjectionKey<SharedBuckets> = Symbol("session-buckets")
let idleSeq = 0

export function createSharedBuckets(): SharedBuckets {
  return new Map()
}

export function provideSharedBuckets(): SharedBuckets {
  const store = createSharedBuckets()
  provide(sharedKey, store)
  return store
}

// 外部：嵌套在 reactive Map 里的数组不保证触发 computed，桶里存显式 ref
export function useSessionBuckets<T>(
  create: () => T,
  release?: (value: T) => void,
  name?: BucketName,
  store?: SharedBuckets,
  isEmpty?: (value: T) => boolean,
) {
  const stores = name
    ? (store ?? (getCurrentInstance() ? inject(sharedKey, undefined) : undefined))
    : undefined
  let shared = stores?.get(name!) as Map<string, T> | undefined

  if (stores && !shared) stores.set(name!, (shared = new Map()))
  const buckets = shared ?? new Map<string, T>()
  const idle = shared ? `welcome-${++idleSeq}` : ""
  const key = ref(idle)

  function drop(target: string) {
    const value = buckets.get(target)

    if (value === undefined) return
    release?.(value)
    buckets.delete(target)
  }

  function pruneEmpty(keep: string) {
    if (!isEmpty) return

    for (const [entryKey, value] of buckets) {
      if (entryKey !== keep && isEmpty(value)) drop(entryKey)
    }
  }

  function forKey(sessionId: string | undefined): T {
    const target = sessionId ?? idle
    let value = buckets.get(target)

    if (value === undefined) {
      buckets.set(target, (value = create()))

      if (buckets.size > MAX_BUCKETS) pruneEmpty(target)
    }

    return value
  }

  function peek(sessionId: string | undefined): T | undefined {
    return buckets.get(sessionId ?? idle)
  }

  function current(): T {
    return forKey(key.value)
  }

  function setKey(sessionId: string | undefined) {
    const prev = key.value
    const next = sessionId ?? idle

    if (prev !== next && isEmpty) {
      const prevValue = buckets.get(prev)

      if (prevValue !== undefined && isEmpty(prevValue)) drop(prev)
    }

    key.value = next

    if (buckets.size > MAX_BUCKETS) pruneEmpty(next)
  }

  function handOff(sessionId: string) {
    const value = buckets.get(idle)

    if (value === undefined || buckets.has(sessionId)) return
    buckets.set(sessionId, value)
    buckets.delete(idle)
  }

  function clearAll() {
    if (release) buckets.forEach((value) => release(value))
    buckets.clear()
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      if (shared) drop(idle)
      else clearAll()
    })
  }

  return { current, forKey, peek, setKey, handOff, clearAll, shared: shared !== undefined }
}
