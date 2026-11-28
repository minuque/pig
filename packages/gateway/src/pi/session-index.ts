import { readdir, readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import { getAgentDir } from "@earendil-works/pi-coding-agent"
import { writeJsonAtomic } from "../system/pig-file.js"
import { indexSessionStream, indexSessionText, type IndexedSession } from "./session-scan.js"

export { indexSessionText, type IndexedSession }

const INDEX_CONCURRENCY = 6
const INDEX_CACHE_VERSION = 1

export interface SessionIndexOptions {
  cacheFile?: string
}

type Cached = { mtimeMs: number; size: number; session: IndexedSession | undefined }

type StoredSession = Omit<IndexedSession, "created" | "modified"> & {
  createdAt: number
  modifiedAt: number
}

type StoredCache = {
  version: number
  entries: Record<string, { mtimeMs: number; size: number; session?: StoredSession }>
}

async function mapWithLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const current = next
      next += 1
      results[current] = await fn(items[current]!)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(Math.max(1, limit), items.length) }, () => worker()),
  )
  return results
}

function hydrateSession(stored: StoredSession | undefined): IndexedSession | undefined {
  if (!stored) return undefined
  return {
    ...stored,
    created: new Date(stored.createdAt),
    modified: new Date(stored.modifiedAt),
  }
}

function serializeSession(session: IndexedSession | undefined): StoredSession | undefined {
  if (!session) return undefined
  const { created, modified, ...rest } = session
  return { ...rest, createdAt: created.getTime(), modifiedAt: modified.getTime() }
}

export class SessionIndex {
  private readonly cache = new Map<string, Cached>()
  private readonly cacheFile: string | undefined
  private cacheLoaded = false
  private persistChain: Promise<void> = Promise.resolve()

  constructor(
    private readonly sessionDir?: string,
    options?: SessionIndexOptions,
  ) {
    this.cacheFile = options?.cacheFile
  }

  async list(): Promise<IndexedSession[]> {
    await this.loadDiskCache()
    const files = await this.files()
    const live = new Set(files)
    let dirty = false

    for (const path of this.cache.keys()) {
      if (!live.has(path)) {
        this.cache.delete(path)
        dirty = true
      }
    }

    const sessions = await mapWithLimit(files, INDEX_CONCURRENCY, async (path) => {
      const result = await this.read(path)

      if (result.updated) dirty = true
      return result.session
    })

    if (dirty) this.schedulePersist()
    return sessions
      .filter((session): session is IndexedSession => session !== undefined)
      .sort((a, b) => b.modified.getTime() - a.modified.getTime())
  }

  flush(): Promise<void> {
    return this.persistChain
  }

  private async loadDiskCache(): Promise<void> {
    if (this.cacheLoaded) return
    this.cacheLoaded = true

    if (!this.cacheFile) return

    try {
      const parsed = JSON.parse(await readFile(this.cacheFile, "utf8")) as Partial<StoredCache>

      if (parsed.version !== INDEX_CACHE_VERSION || !parsed.entries) return

      for (const [path, entry] of Object.entries(parsed.entries)) {
        if (
          !entry ||
          typeof entry.mtimeMs !== "number" ||
          typeof entry.size !== "number" ||
          (entry.session && typeof entry.session.id !== "string")
        )
          continue
        this.cache.set(path, {
          mtimeMs: entry.mtimeMs,
          size: entry.size,
          session: hydrateSession(entry.session),
        })
      }
    } catch {}
  }

  private schedulePersist(): void {
    const file = this.cacheFile

    if (!file) return
    const entries: StoredCache["entries"] = {}

    for (const [path, cached] of this.cache) {
      const session = serializeSession(cached.session)
      entries[path] = {
        mtimeMs: cached.mtimeMs,
        size: cached.size,
        ...(session ? { session } : {}),
      }
    }

    const payload: StoredCache = { version: INDEX_CACHE_VERSION, entries }
    this.persistChain = this.persistChain.then(
      () => writeJsonAtomic(file, payload).catch(() => undefined),
      () => writeJsonAtomic(file, payload).catch(() => undefined),
    )
  }

  private async read(
    path: string,
  ): Promise<{ session: IndexedSession | undefined; updated: boolean }> {
    try {
      const info = await stat(path)
      const cached = this.cache.get(path)

      if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size)
        return { session: cached.session, updated: false }

      const session = await indexSessionStream(path, info.mtime, `${info.mtimeMs}:${info.size}`)
      this.cache.set(path, { mtimeMs: info.mtimeMs, size: info.size, session })
      return { session, updated: true }
    } catch {
      return { session: undefined, updated: false }
    }
  }

  private async files(): Promise<string[]> {
    if (this.sessionDir) return jsonlIn(this.sessionDir)
    const root = join(getAgentDir(), "sessions")
    const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
    const nested = await Promise.all(
      entries
        .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
        .map((entry) => jsonlIn(join(root, entry.name))),
    )
    return nested.flat()
  }
}

async function jsonlIn(dir: string): Promise<string[]> {
  const names = await readdir(dir).catch(() => [])
  return names.filter((name) => name.endsWith(".jsonl")).map((name) => join(dir, name))
}
