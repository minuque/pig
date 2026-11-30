import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { getShellConfig } from "@earendil-works/pi-coding-agent"
import type { PiSettingsView, PiTimeoutSetting } from "@pig/protocol"

import { writeTextAtomic } from "../system/pig-file.js"
import {
  applyModelCompactionOverride,
  applyPiSettingsPatch,
  CACHE_WARMING_MODES,
  CODEMODE_MODES,
  isRecord,
  PiSettingsError,
  STEERING_MODES,
  TRANSPORTS,
  validatePiSettingsPatch,
} from "./pi-settings-patch.js"

export { PiSettingsError }

export const PI_SETTINGS_DEFAULTS: Omit<PiSettingsView, "file" | "defaultShellPath"> = {
  compaction: {
    enabled: true,
    reserveTokens: 16_384,
    keepRecentTokens: 20_000,
  },
  steeringMode: "one-at-a-time",
  cacheWarming: "idle",
  transport: "auto",
  httpProxy: "",
  httpIdleTimeoutMs: 300_000,
  websocketConnectTimeoutMs: 15_000,
  images: {
    autoResize: true,
    blockImages: false,
  },
  retry: {
    enabled: true,
    maxRetries: 3,
    baseDelayMs: 2_000,
    maxAgentDelayMs: 60_000,
    provider: {
      timeoutMs: null,
      maxRetries: null,
      maxRetryDelayMs: 60_000,
    },
  },
  shellPath: "",
  shellCommandPrefix: "",
  thinkingBudgets: {
    minimal: null,
    low: null,
    medium: null,
    high: null,
  },
  defaultTools: null,
  codemode: {
    mode: "on",
    inlineBudget: 3_000,
  },
  hideThinkingBlock: false,
}

let cachedDefaultShellPath: string | null | undefined

export function resolveDefaultShellPath(): string | null {
  if (cachedDefaultShellPath !== undefined) return cachedDefaultShellPath

  try {
    cachedDefaultShellPath = getShellConfig().shell
  } catch {
    cachedDefaultShellPath = null
  }

  return cachedDefaultShellPath
}

const writeQueues = new Map<string, Promise<unknown>>()

function enumOf<T extends string>(value: unknown, allowed: ReadonlySet<T>, fallback: T): T {
  return typeof value === "string" && allowed.has(value as T) ? (value as T) : fallback
}

function boolOf(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}

function nonNegIntOf(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null
}

function nonNegIntOrDefault(value: unknown, fallback: number): number {
  return nonNegIntOf(value) ?? fallback
}

function timeoutOf(value: unknown, fallback: number): PiTimeoutSetting {
  if (typeof value === "string" && value.trim().toLowerCase() === "disabled") return "disabled"

  if (value === 0) return "disabled"

  if (typeof value === "number" && Number.isFinite(value) && value > 0) return Math.floor(value)
  return fallback
}

function toolsOf(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim())
}

function projectPiSettings(file: string, raw: Record<string, unknown>): PiSettingsView {
  const compaction = isRecord(raw.compaction) ? raw.compaction : {}
  const images = isRecord(raw.images) ? raw.images : {}
  const retry = isRecord(raw.retry) ? raw.retry : {}
  const providerRetry = isRecord(retry.provider) ? retry.provider : {}
  const budgets = isRecord(raw.thinkingBudgets) ? raw.thinkingBudgets : {}
  const codemode = isRecord(raw.codemode) ? raw.codemode : {}
  const defaults = PI_SETTINGS_DEFAULTS

  return {
    file,
    defaultShellPath: resolveDefaultShellPath(),
    compaction: {
      enabled: boolOf(compaction.enabled, defaults.compaction.enabled),
      reserveTokens: nonNegIntOrDefault(
        compaction.reserveTokens,
        defaults.compaction.reserveTokens,
      ),
      keepRecentTokens: nonNegIntOrDefault(
        compaction.keepRecentTokens,
        defaults.compaction.keepRecentTokens,
      ),
    },
    steeringMode: enumOf(raw.steeringMode, STEERING_MODES, defaults.steeringMode),
    cacheWarming: enumOf(raw.cacheWarming, CACHE_WARMING_MODES, defaults.cacheWarming),
    transport: enumOf(raw.transport, TRANSPORTS, defaults.transport),
    httpProxy: typeof raw.httpProxy === "string" ? raw.httpProxy.trim() : defaults.httpProxy,
    httpIdleTimeoutMs: timeoutOf(raw.httpIdleTimeoutMs, defaults.httpIdleTimeoutMs as number),
    websocketConnectTimeoutMs: timeoutOf(
      raw.websocketConnectTimeoutMs,
      defaults.websocketConnectTimeoutMs as number,
    ),
    images: {
      autoResize: boolOf(images.autoResize, defaults.images.autoResize),
      blockImages: boolOf(images.blockImages, defaults.images.blockImages),
    },
    retry: {
      enabled: boolOf(retry.enabled, defaults.retry.enabled),
      maxRetries: nonNegIntOrDefault(retry.maxRetries, defaults.retry.maxRetries),
      baseDelayMs: nonNegIntOrDefault(retry.baseDelayMs, defaults.retry.baseDelayMs),
      maxAgentDelayMs: nonNegIntOrDefault(retry.maxAgentDelayMs, defaults.retry.maxAgentDelayMs),
      provider: {
        timeoutMs: nonNegIntOf(providerRetry.timeoutMs),
        maxRetries: nonNegIntOf(providerRetry.maxRetries),
        maxRetryDelayMs: nonNegIntOrDefault(
          providerRetry.maxRetryDelayMs,
          defaults.retry.provider.maxRetryDelayMs,
        ),
      },
    },
    shellPath: typeof raw.shellPath === "string" ? raw.shellPath.trim() : defaults.shellPath,
    shellCommandPrefix:
      typeof raw.shellCommandPrefix === "string" && raw.shellCommandPrefix.trim().length > 0
        ? raw.shellCommandPrefix
        : defaults.shellCommandPrefix,
    thinkingBudgets: {
      minimal: nonNegIntOf(budgets.minimal),
      low: nonNegIntOf(budgets.low),
      medium: nonNegIntOf(budgets.medium),
      high: nonNegIntOf(budgets.high),
    },
    defaultTools: toolsOf(raw.defaultTools),
    codemode: {
      mode: enumOf(codemode.mode, CODEMODE_MODES, defaults.codemode.mode),
      inlineBudget: nonNegIntOrDefault(codemode.inlineBudget, defaults.codemode.inlineBudget),
    },
    hideThinkingBlock: boolOf(raw.hideThinkingBlock, defaults.hideThinkingBlock),
  }
}

async function readRawSettings(
  file: string,
): Promise<{ parsed: Record<string, unknown>; indent: string }> {
  if (!existsSync(file)) return { parsed: {}, indent: "  " }
  const text = await readFile(file, "utf8")
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const indent = (clean && /^([ \t]+)\S/m.exec(clean)?.[1]) || "  "
  let parsed: unknown

  try {
    parsed = JSON.parse(clean)
  } catch {
    throw new PiSettingsError(409, "INVALID_SETTINGS_JSON")
  }

  if (!isRecord(parsed)) throw new PiSettingsError(409, "INVALID_SETTINGS_JSON")
  return { parsed, indent }
}

function enqueueWrite<T>(file: string, fn: () => Promise<T>): Promise<T> {
  const prev = writeQueues.get(file) ?? Promise.resolve()
  const next = prev.catch(() => undefined).then(fn)
  const settled = next.then(
    () => undefined,
    () => undefined,
  )

  writeQueues.set(file, settled)
  void settled.finally(() => {
    if (writeQueues.get(file) === settled) writeQueues.delete(file)
  })
  return next
}

export function piSettingsFile(agentDir: string): string {
  return join(agentDir, "settings.json")
}

export async function readPiSettings(agentDir: string): Promise<PiSettingsView> {
  const file = piSettingsFile(agentDir)
  const { parsed } = await readRawSettings(file)
  return projectPiSettings(file, parsed)
}

export async function patchPiSettings(
  agentDir: string,
  rawPatch: unknown,
): Promise<PiSettingsView> {
  const patch = validatePiSettingsPatch(rawPatch)
  const file = piSettingsFile(agentDir)

  return enqueueWrite(file, async () => {
    const { parsed, indent } = await readRawSettings(file)
    const next = applyPiSettingsPatch(parsed, patch)

    await writeTextAtomic(file, `${JSON.stringify(next, null, indent)}\n`)
    return projectPiSettings(file, next)
  })
}

export async function patchModelCompactionOverride(
  agentDir: string,
  modelKey: string,
  patch: { reserveTokens?: number | null; keepRecentTokens?: number | null },
): Promise<void> {
  const file = piSettingsFile(agentDir)

  await enqueueWrite(file, async () => {
    const { parsed, indent } = await readRawSettings(file)
    const next = applyModelCompactionOverride(parsed, modelKey, patch)

    if (!existsSync(file) && Object.keys(next).length === 0) return
    await writeTextAtomic(file, `${JSON.stringify(next, null, indent)}\n`)
  })
}
