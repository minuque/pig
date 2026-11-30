import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { writeJsonAtomic } from "./pig-file.js"

export function extensionKey(path: string): string {
  const full = resolve(path)
  return process.platform === "win32" ? full.toLowerCase() : full
}

export interface ExtensionToggles {
  enabled: ReadonlySet<string>
  disabled: ReadonlySet<string>
}

interface Stored {
  enabled: string[]
  disabled: string[]
}

function strings(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : undefined
}

function parse(raw: string): Stored | undefined {
  try {
    const value: unknown = JSON.parse(raw)

    if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined
    const record = value as Record<string, unknown>
    const enabled = strings(record.enabled ?? [])
    const disabled = strings(record.disabled ?? [])
    return enabled && disabled ? { enabled, disabled } : undefined
  } catch {
    return undefined
  }
}

export class ExtensionAllowlist {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(readonly file: string) {}

  read(): ExtensionToggles {
    const stored = this.load() ?? { enabled: [], disabled: [] }
    return {
      enabled: new Set(stored.enabled.map(extensionKey)),
      disabled: new Set(stored.disabled.map(extensionKey)),
    }
  }

  set(path: string, enabled: boolean, onByDefault = false): Promise<void> {
    const task = this.queue.then(async () => {
      const current = this.load()

      if (current === undefined) throw new Error(`${this.file} 无法解析，拒绝覆写`)
      const key = extensionKey(path)
      const list = onByDefault ? "disabled" : "enabled"
      const next = current[list].filter((item) => extensionKey(item) !== key)

      if (enabled !== onByDefault) next.push(resolve(path))
      await writeJsonAtomic(this.file, { ...current, [list]: next })
    })

    this.queue = task.catch(() => undefined)
    return task
  }

  private load(): Stored | undefined {
    if (!existsSync(this.file)) return { enabled: [], disabled: [] }
    return parse(readFileSync(this.file, "utf8"))
  }
}
