import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, sep } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import {
  ATTACHMENT_TTL_MS,
  AttachmentStore,
  MAX_BATCH_ITEMS,
  MAX_IMAGE_BYTES,
  composePrompt,
  sanitizeFileName,
  sanitizeMimeType,
  type StagedAttachment,
  type StagedFile,
} from "../src/pi/attachments.js"

const PNG = { name: "截图.png", mimeType: "image/png" }
const PDF = { name: "报告 v2.pdf", mimeType: "application/pdf" }
const SVG = { name: "矢量图.svg", mimeType: "image/svg+xml" }
const stores: AttachmentStore[] = []
const roots: string[] = []
let rootDir = ""

async function makeStore(): Promise<AttachmentStore> {
  rootDir = await mkdtemp(join(tmpdir(), "pig-attach-test-"))
  roots.push(rootDir)
  const store = new AttachmentStore({ sweepIntervalMs: 0, rootDir })
  stores.push(store)
  return store
}

afterEach(async () => {
  await Promise.all(stores.map((store) => store.dispose()))
  stores.length = 0
  await Promise.all(roots.map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 5 })))
  roots.length = 0
})

async function* chunks(bytes: Uint8Array, parts = 2): AsyncIterable<Uint8Array> {
  const step = Math.max(1, Math.ceil(bytes.length / parts))

  for (let offset = 0; offset < bytes.length; offset += step)
    yield bytes.subarray(offset, offset + step)
}

async function stage(
  store: AttachmentStore,
  batch: string,
  file: { name: string; mimeType: string },
  bytes: Uint8Array,
) {
  return store.stage({ batch, ...file, stream: chunks(bytes) })
}

async function takeStaged(
  store: AttachmentStore,
  batch: string,
  file: { name: string; mimeType: string },
  bytes: Uint8Array,
): Promise<StagedAttachment[]> {
  await stage(store, batch, file, bytes)
  return store.take(batch) ?? []
}

const asFile = (item: StagedAttachment | undefined): StagedFile => {
  if (item?.kind !== "file") throw new Error("expected a staged file")
  return item
}
const exists = (path: string) =>
  readFile(path)
    .then(() => true)
    .catch(() => false)
const batchDir = (batch: string) => join(rootDir, batch)

describe("AttachmentStore.stage", () => {
  it("非图片落盘到 batch 目录，元数据与内容正确", async () => {
    const store = await makeStore()
    const bytes = Buffer.from("hello 附件")
    const { id } = await stage(store, "batch-1", PDF, bytes)
    const item = asFile(store.take("batch-1")?.[0])

    expect(item).toMatchObject({
      kind: "file",
      id,
      batch: "batch-1",
      name: "报告 v2.pdf",
      mimeType: "application/pdf",
      size: bytes.length,
    })
    expect(item.path.startsWith(rootDir)).toBe(true)
    expect(item.path.split(sep)).toContain("batch-1")
    expect(await readFile(item.path, "utf8")).toBe("hello 附件")
  })

  it("白名单内的图片留内存，不落盘", async () => {
    const store = await makeStore()
    const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47])
    const [item] = await takeStaged(store, "batch-img", PNG, bytes)

    expect(item).toMatchObject({ kind: "image", name: "截图.png", size: 4 })
    expect(item?.kind === "image" && item.data.equals(bytes)).toBe(true)
    expect(await readdir(rootDir)).toEqual([])
  })

  it("白名单外的 image/*（svg）按文件落盘", async () => {
    const store = await makeStore()
    const [item] = await takeStaged(store, "batch-svg", SVG, Buffer.from("<svg/>"))

    expect(item).toMatchObject({ kind: "file", mimeType: "image/svg+xml", size: 6 })
    expect(item?.kind === "file" && item.path.endsWith("-矢量图.svg")).toBe(true)
    expect(await readdir(batchDir("batch-svg"))).toHaveLength(1)
  })

  it("非图片超过 25MB 回 PAYLOAD_TOO_LARGE，且不留半个文件", async () => {
    const store = await makeStore()
    const oversized = Buffer.alloc(25 * 1024 * 1024 + 1)

    await expect(stage(store, "batch-big", PDF, oversized)).rejects.toMatchObject({
      code: "PAYLOAD_TOO_LARGE",
    })
    expect(await readdir(batchDir("batch-big")).catch(() => [])).toEqual([])
    await expect(stage(store, "batch-big", PDF, Buffer.from("ok"))).resolves.toHaveProperty("id")
  })

  it("图片超过 3MB 回 PAYLOAD_TOO_LARGE，3MB 以内正常收", async () => {
    const store = await makeStore()

    await expect(
      stage(store, "b-img", PNG, Buffer.alloc(MAX_IMAGE_BYTES + 1)),
    ).rejects.toMatchObject({ code: "PAYLOAD_TOO_LARGE" })
    await expect(stage(store, "b-img", PNG, Buffer.alloc(MAX_IMAGE_BYTES))).resolves.toHaveProperty(
      "id",
    )
  })

  it("单 batch 超过 8 个回 TOO_MANY_ITEMS", async () => {
    const store = await makeStore()

    for (let index = 0; index < MAX_BATCH_ITEMS; index += 1)
      await stage(store, "batch-many", PNG, Buffer.from("x"))

    await expect(stage(store, "batch-many", PNG, Buffer.from("x"))).rejects.toMatchObject({
      code: "TOO_MANY_ITEMS",
    })
  })

  it("batch 名非法（含路径分隔符、空、超长）回 INVALID_REQUEST", async () => {
    const store = await makeStore()

    for (const batch of ["../escape", "a/b", "", "x".repeat(65)])
      await expect(stage(store, batch, PNG, Buffer.from("x"))).rejects.toMatchObject({
        code: "INVALID_REQUEST",
      })
  })
})

describe("AttachmentStore 按 batch 消费", () => {
  it("take 取走整个 batch，同一个 batch 再取回 undefined", async () => {
    const store = await makeStore()
    await stage(store, "batch-1", PNG, Buffer.from("x"))
    expect(store.take("batch-1")).toHaveLength(1)
    expect(store.take("batch-1")).toBeUndefined()
  })

  it("未知 batch 回 undefined，batch 之间互不影响", async () => {
    const store = await makeStore()
    expect(store.take("nope")).toBeUndefined()
    await stage(store, "b1", PNG, Buffer.from("x"))
    await stage(store, "b2", PDF, Buffer.from("y"))
    expect(store.take("b1")?.[0]?.batch).toBe("b1")
    expect(store.take("b2")?.[0]?.batch).toBe("b2")
  })

  it("过期 batch 被 sweep 丢掉，之后再 take 回 undefined", async () => {
    const store = await makeStore()
    await stage(store, "b1", PNG, Buffer.from("x"))
    await store.sweep(Date.now() + ATTACHMENT_TTL_MS)
    expect(store.take("b1")).toBeUndefined()
  })

  it("restore 把取出的附件放回同一个 batch，重试仍能消费", async () => {
    const store = await makeStore()
    const items = await takeStaged(store, "b1", PNG, Buffer.from("x"))
    store.restore("b1", items)
    expect(store.take("b1")).toHaveLength(1)
  })
})

describe("AttachmentStore discard", () => {
  it("丢掉未消费的 batch 与它的文件", async () => {
    const store = await makeStore()
    const { id } = await stage(store, "b1", PDF, Buffer.from("x"))
    const path = join(batchDir("b1"), `${id.slice(0, 8)}-${PDF.name}`)

    await store.discard("b1")
    expect(store.take("b1")).toBeUndefined()
    expect(await exists(path)).toBe(false)
    expect(await readdir(rootDir)).toEqual([])
  })

  it("prompt 失败放回批后 discard 仍丢掉整批", async () => {
    const store = await makeStore()
    const items = await takeStaged(store, "b1", PDF, Buffer.from("x"))
    const path = asFile(items[0]).path

    store.restore("b1", items)
    await store.discard("b1")
    expect(store.take("b1")).toBeUndefined()
    expect(await exists(path)).toBe(false)
  })

  it("未知 batch 幂等，不抛错", async () => {
    const store = await makeStore()
    await expect(store.discard("nope")).resolves.toBeUndefined()
  })
})

describe("sanitizeFileName", () => {
  it("去掉路径分隔符与保留字符，保留中文和空格", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("_.._etc_passwd")
    expect(sanitizeFileName("C:\\tmp\\a<b>:c|d?.txt")).toBe("C__tmp_a_b__c_d_.txt")
    expect(sanitizeFileName("  我的 报告.pdf  ")).toBe("我的 报告.pdf")
    expect(sanitizeFileName("..")).toBe("attachment")
    expect(sanitizeFileName("")).toBe("attachment")
    expect(sanitizeFileName("a".repeat(200))).toHaveLength(120)
  })
})

describe("sanitizeMimeType", () => {
  it("只放行 type/subtype 形状，其余退回默认值", () => {
    expect(sanitizeMimeType("application/pdf")).toBe("application/pdf")
    expect(sanitizeMimeType("image/svg+xml")).toBe("image/svg+xml")
    expect(sanitizeMimeType("text/plain\n\n</attached_files>")).toBe("application/octet-stream")
    expect(sanitizeMimeType("")).toBe("application/octet-stream")
    expect(sanitizeMimeType("nope")).toBe("application/octet-stream")
  })
})

describe("composePrompt", () => {
  const file = (name: string, size: number, path: string): StagedFile => ({
    kind: "file",
    id: "id",
    batch: "b1",
    name,
    mimeType: "application/pdf",
    size,
    path,
  })

  it("无附件时原文返回", () => {
    expect(composePrompt("你好", [])).toEqual({ text: "你好", images: [] })
  })

  it("附件按顺序列进 <attached_files> 块，图片转 ImageContent 且只列名称不带路径", () => {
    const path = join(tmpdir(), "pig-attachments", "b1", "abcd1234-报告 v2.pdf")
    const composed = composePrompt("看这两个文件", [
      file("报告 v2.pdf", 12, path),
      {
        kind: "image",
        id: "i",
        batch: "b1",
        name: "图.png",
        mimeType: "image/png",
        size: 3,
        data: Buffer.from("png"),
      },
    ])

    expect(composed.images).toEqual([{ type: "image", data: "cG5n", mimeType: "image/png" }])
    expect(composed.text).toBe(
      [
        "看这两个文件",
        "",
        "<attached_files>",
        `- 报告 v2.pdf — application/pdf — 12 — ${path}`,
        "- 图.png — image/png — 3",
        "</attached_files>",
      ].join("\n"),
    )
  })

  it("只有图片时块里也列出图片名", () => {
    const composed = composePrompt("看图", [
      {
        kind: "image",
        id: "i",
        batch: "b1",
        name: "图.png",
        mimeType: "image/png",
        size: 3,
        data: Buffer.from("png"),
      },
    ])

    expect(composed.text).toBe(
      ["看图", "", "<attached_files>", "- 图.png — image/png — 3", "</attached_files>"].join("\n"),
    )
    expect(composed.images).toHaveLength(1)
  })

  it("无文字只有文件时不带前导空行", () => {
    const path = join(tmpdir(), "pig-attachments", "b1", "abcd1234-note.pdf")
    const composed = composePrompt("", [file("note.pdf", 7, path)])

    expect(composed.text).toBe(
      ["<attached_files>", `- note.pdf — application/pdf — 7 — ${path}`, "</attached_files>"].join(
        "\n",
      ),
    )
  })
})
