import { createRenderer, defineComponent, h } from "vue"
import { describe, expect, it } from "vitest"
import {
  useComposerQueue,
  type ComposerQueueApi,
} from "@features/composer/hooks/use-composer-queue.js"
import {
  createSharedBuckets,
  provideSharedBuckets,
  useSessionBuckets,
} from "@features/composer/hooks/use-session-buckets.js"

const noop = () => {}
const node = () => ({})
const { createApp } = createRenderer<object, object>({
  patchProp: noop,
  insert: noop,
  remove: noop,
  createElement: node,
  createText: node,
  createComment: node,
  setText: noop,
  setElementText: noop,
  parentNode: () => null,
  nextSibling: () => null,
})

function twoSides() {
  const store = createSharedBuckets()
  const side = () => useSessionBuckets(() => ({ items: [] as string[] }), undefined, "queue", store)
  return { left: side(), right: side() }
}

describe("两侧共用的按会话暂存", () => {
  it("两侧都在新会话页时各用各的暂存", () => {
    const { left, right } = twoSides()

    left.current().items.push("左侧附件")

    expect(right.current().items).toEqual([])
  })

  it("新会话页的暂存交给新会话后，另一侧打开这个会话也拿得到", () => {
    const { left, right } = twoSides()

    left.current().items.push("待发")
    left.handOff("s1")
    right.setKey("s1")

    expect(right.current().items).toEqual(["待发"])
    expect(left.forKey(undefined).items).toEqual([])
  })

  it("壳层用 provideSharedBuckets 返回的桶建队列时，与子面板 inject 到的是同一份", () => {
    let shellQueue!: ComposerQueueApi
    let childQueue!: ComposerQueueApi
    const Child = defineComponent({
      setup() {
        childQueue = useComposerQueue()
        return () => null
      },
    })
    const Shell = defineComponent({
      setup() {
        const buckets = provideSharedBuckets()
        shellQueue = useComposerQueue(buckets)
        return () => h(Child)
      },
    })
    const app = createApp(Shell)

    app.mount({})

    childQueue.setKey("s1")
    childQueue.enqueue("后台待发")

    expect(shellQueue.shiftFor("s1")?.text).toBe("后台待发")
    expect(childQueue.sizeFor("s1")).toBe(0)
    app.unmount()
  })

  it("只读 sizeFor / shiftFor 不替未访会话建桶，空队列切走后释放空桶", () => {
    const store = createSharedBuckets()
    const queue = useComposerQueue(store)

    expect(queue.sizeFor("unvisited")).toBe(0)
    expect(queue.shiftFor("unvisited")).toBeUndefined()
    expect(store.get("queue")?.has("unvisited")).toBe(false)

    queue.setKey("s1")
    queue.enqueue("a")
    expect(store.get("queue")?.has("s1")).toBe(true)
    expect(queue.shift()?.text).toBe("a")

    queue.setKey("s2")
    expect(store.get("queue")?.has("s1")).toBe(false)
  })
})
