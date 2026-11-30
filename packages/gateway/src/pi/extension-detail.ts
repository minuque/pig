import { readdir, readFile, realpath, stat } from "node:fs/promises"
import { basename, extname, isAbsolute, join, relative, resolve, sep } from "node:path"
import type { ExtensionCapability, ExtensionDetailView, FileTextResponse } from "@pig/protocol"
import { extensionKey } from "../system/extension-allowlist.js"
import type { ExtensionSource } from "./user-extensions.js"

const MAX_FILES = 200
const TEXT_LIMIT = 1024 * 1024
const IMAGE_LIMIT = 512 * 1024
const BINARY_PROBE = 8000
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "coverage"])
const CODE_FILES = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"])
const IMAGE_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
}

export interface LoadedCapabilities {
  tools: ExtensionCapability[]
  commands: ExtensionCapability[]
}

function inside(root: string, target: string): boolean {
  const rel = relative(extensionKey(root), extensionKey(target))
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel)
}

async function readText(path: string): Promise<string | undefined> {
  return readFile(path, "utf8").catch(() => undefined)
}

async function listFiles(root: string): Promise<string[]> {
  const files: string[] = []
  const queue = [root]

  while (queue.length && files.length < MAX_FILES) {
    const dir = queue.shift()!
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])

    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = join(dir, entry.name)

      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) queue.push(full)
      } else if (
        entry.isFile() &&
        CODE_FILES.has(extname(entry.name).toLowerCase()) &&
        files.length < MAX_FILES
      ) {
        files.push(relative(root, full).split(sep).join("/"))
      }
    }
  }

  return files
}

async function inlineImages(markdown: string, root: string): Promise<string> {
  const pattern = /!\[([^\]]*)\]\(([^)\s]+)\)/g
  const replacements = await Promise.all(
    [...markdown.matchAll(pattern)].map(async (match) => {
      const target = match[2] ?? ""
      const type = IMAGE_TYPES[extname(target).toLowerCase()]

      if (!type || /^[a-z]+:/i.test(target)) return match[0]
      const file = resolve(root, target)

      if (!inside(root, file)) return match[0]
      const info = await stat(file).catch(() => undefined)

      if (!info?.isFile() || info.size > IMAGE_LIMIT) return match[0]
      const data = (await readFile(file)).toString("base64")
      return `![${match[1] ?? ""}](data:${type};base64,${data})`
    }),
  )
  let index = 0
  return markdown.replace(pattern, () => replacements[index++] ?? "")
}

async function readme(source: ExtensionSource, locale: string): Promise<string> {
  if (source.single) return ""
  const names = locale.startsWith("en")
    ? ["README.en.md", "README.md"]
    : ["README.md", "README.en.md"]

  for (const name of names) {
    const text = await readText(join(source.root, name))

    if (text !== undefined) return inlineImages(text, source.root)
  }

  const manifest = await readText(join(source.root, "package.json"))

  try {
    const description: unknown = manifest ? JSON.parse(manifest).description : undefined
    return typeof description === "string" ? description : ""
  } catch {
    return ""
  }
}

export async function readExtensionDetail(
  source: ExtensionSource,
  locale: string,
  loaded: LoadedCapabilities | undefined,
): Promise<ExtensionDetailView> {
  const entry = source.single
    ? basename(source.view.path)
    : relative(source.root, source.view.path).split(sep).join("/")

  return {
    readme: await readme(source, locale),
    files: source.single ? [entry] : await listFiles(source.root),
    entry,
    loaded: Boolean(loaded),
    tools: loaded?.tools ?? [],
    commands: loaded?.commands ?? [],
  }
}

export async function readExtensionFile(
  source: ExtensionSource,
  file: string,
): Promise<{ status: 200; data: FileTextResponse } | { status: 403 | 404 }> {
  const name = file.trim()

  if (!name) return { status: 403 }
  const candidate = resolve(source.root, name)

  if (
    source.single
      ? extensionKey(candidate) !== extensionKey(source.view.path)
      : !inside(source.root, candidate)
  )
    return { status: 403 }
  let realRoot: string
  let realFile: string

  try {
    ;[realRoot, realFile] = await Promise.all([realpath(source.root), realpath(candidate)])
  } catch {
    return { status: 404 }
  }

  if (!inside(realRoot, realFile)) return { status: 403 }
  const info = await stat(realFile).catch(() => undefined)

  if (!info?.isFile()) return { status: 404 }

  if (info.size > TEXT_LIMIT)
    return { status: 200, data: { size: info.size, binary: false, tooLarge: true } }
  const bytes = await readFile(realFile)

  if (bytes.subarray(0, BINARY_PROBE).includes(0))
    return { status: 200, data: { size: info.size, binary: true, tooLarge: false } }
  return {
    status: 200,
    data: { content: bytes.toString("utf8"), size: info.size, binary: false, tooLarge: false },
  }
}
