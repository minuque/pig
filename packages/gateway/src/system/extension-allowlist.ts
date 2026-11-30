import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { writeJsonAtomic } from "./pig-file.js"

export function extensionKey(path: string): string {
  const full = resolve(path)
  return process.platform === "win32" ? full.toLowerCase() : full
}

function parse(raw: string): string[] | undefined {
  try {
    const value: unknown = JSON.parse(raw)

    if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined
    const enabled = (value as Record<string, unknown>).enabled
    return Array.isArray(enabled) && enabled.every((item) => typeof item === "string")
      ? enabled
      : undefined
  } catch {
    return undefined
  }
}

export class ExtensionAllowlist {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(readonly file: string) {}

  read(): ReadonlySet<string> {
    return new Set((this.load() ?? []).map(extensionKey))
  }

  set(path: string, enabled: boolean): Promise<void> {
    const task = this.queue.then(async () => {
      const current = this.load()

      if (current === undefined) throw new Error(`${this.file} 无法解析，拒绝覆写`)
      const key = extensionKey(path)
      const next = current.filter((item) => extensionKey(item) !== key)

      if (enabled) next.push(resolve(path))
      await writeJsonAtomic(this.file, { enabled: next })
    })

    this.queue = task.catch(() => undefined)
    return task
  }

  private load(): string[] | undefined {
    if (!existsSync(this.file)) return []
    return parse(readFileSync(this.file, "utf8"))
  }
}
