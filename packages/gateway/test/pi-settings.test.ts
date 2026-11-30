import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  PI_SETTINGS_DEFAULTS,
  PiSettingsError,
  patchModelCompactionOverride,
  patchPiSettings,
  piSettingsFile,
  readPiSettings,
  resolveDefaultShellPath,
} from "../src/pi/pi-settings.js"
import { resolveProviderHttpConfig } from "../src/server/provider-http.js"

let temp: string
let agentDir: string

beforeEach(async () => {
  temp = await mkdtemp(join(tmpdir(), "pig-pi-settings-"))
  agentDir = join(temp, "agent")
  await mkdir(agentDir, { recursive: true })
})

afterEach(async () => {
  await rm(temp, { recursive: true, force: true, maxRetries: 5 })
})

describe("readPiSettings / patchPiSettings", () => {
  it("文件不存在时返回默认值和路径", async () => {
    const view = await readPiSettings(agentDir)

    expect(view).toEqual({
      file: piSettingsFile(agentDir),
      defaultShellPath: resolveDefaultShellPath(),
      ...PI_SETTINGS_DEFAULTS,
    })
    expect(existsSync(piSettingsFile(agentDir))).toBe(false)
  })

  it("保留未知字段、嵌套覆盖字段与原缩进", async () => {
    const file = piSettingsFile(agentDir)
    const initial = {
      theme: "dark",
      defaultProvider: "openai",
      defaultModel: "gpt-5",
      skills: ["~/extra"],
      compaction: {
        modelOverrides: {
          "openai/gpt-5": { reserveTokens: 32_000 },
        },
      },
    }

    await writeFile(file, `${JSON.stringify(initial, null, 4)}\n`, "utf8")

    const updated = await patchPiSettings(agentDir, {
      compaction: { enabled: false, reserveTokens: 24_000 },
      steeringMode: "all",
      cacheWarming: "streaming",
      transport: "websocket",
      httpProxy: "http://127.0.0.1:7890",
      images: { autoResize: false, blockImages: true },
      retry: { maxRetries: 5, provider: { timeoutMs: 45_000 } },
      shellPath: "~/bin/bash",
      shellCommandPrefix: "source ~/.bashrc && ",
      thinkingBudgets: { minimal: 512, high: 8192 },
      defaultTools: ["read", "bash", "codemode"],
      codemode: { mode: "only", inlineBudget: 5000 },
    })

    expect(updated.compaction).toEqual({
      enabled: false,
      reserveTokens: 24_000,
      keepRecentTokens: 20_000,
    })
    expect(updated.steeringMode).toBe("all")
    expect(updated.cacheWarming).toBe("streaming")
    expect(updated.transport).toBe("websocket")
    expect(updated.httpProxy).toBe("http://127.0.0.1:7890")
    expect(updated.images).toEqual({ autoResize: false, blockImages: true })
    expect(updated.retry).toEqual({
      enabled: true,
      maxRetries: 5,
      baseDelayMs: 2_000,
      maxAgentDelayMs: 60_000,
      provider: { timeoutMs: 45_000, maxRetries: null, maxRetryDelayMs: 60_000 },
    })
    expect(updated.shellPath).toBe("~/bin/bash")
    expect(updated.shellCommandPrefix).toBe("source ~/.bashrc && ")
    expect(updated.thinkingBudgets).toEqual({
      minimal: 512,
      low: null,
      medium: null,
      high: 8192,
    })
    expect(updated.defaultTools).toEqual(["read", "bash", "codemode"])
    expect(updated.codemode).toEqual({ mode: "only", inlineBudget: 5000 })

    const rawText = await readFile(file, "utf8")

    expect(rawText).toContain('\n    "theme": "dark"')
    expect(JSON.parse(rawText)).toMatchObject({
      theme: "dark",
      defaultProvider: "openai",
      defaultModel: "gpt-5",
      skills: ["~/extra"],
      compaction: {
        enabled: false,
        reserveTokens: 24_000,
        modelOverrides: {
          "openai/gpt-5": { reserveTokens: 32_000 },
        },
      },
    })
  })

  it("传 null 或空串删键并自动清理变空的嵌套对象", async () => {
    const file = piSettingsFile(agentDir)

    await writeFile(
      file,
      JSON.stringify({
        steeringMode: "all",
        httpProxy: "http://127.0.0.1:7890",
        shellPath: "/bin/zsh",
        retry: { maxRetries: 5, provider: { timeoutMs: 1000 } },
        thinkingBudgets: { low: 1024 },
      }),
      "utf8",
    )

    const cleared = await patchPiSettings(agentDir, {
      steeringMode: null,
      httpProxy: "   ",
      shellPath: "",
      retry: { maxRetries: null, provider: { timeoutMs: null } },
      thinkingBudgets: { low: null },
    })

    expect(cleared).toEqual({
      file,
      defaultShellPath: resolveDefaultShellPath(),
      ...PI_SETTINGS_DEFAULTS,
    })
    expect(JSON.parse(await readFile(file, "utf8"))).toEqual({})
  })

  it("规范化超时字段并拒绝非法配置与损坏 JSON", async () => {
    const zeroed = await patchPiSettings(agentDir, {
      httpIdleTimeoutMs: 0,
      websocketConnectTimeoutMs: "disabled",
    })

    expect(zeroed.httpIdleTimeoutMs).toBe("disabled")
    expect(zeroed.websocketConnectTimeoutMs).toBe("disabled")

    for (const invalid of [
      { compaction: { reserveTokens: -1 } },
      { compaction: { keepRecentTokens: 1.5 } },
      { httpIdleTimeoutMs: -10 },
      { httpProxy: "socks5://127.0.0.1:1080" },
      { httpProxy: "not a url" },
      { defaultTools: ["read", "   "] },
      { enableInstallTelemetry: false },
      { unknownField: 1 },
    ]) {
      await expect(patchPiSettings(agentDir, invalid)).rejects.toMatchObject({
        status: 400,
        code: "INVALID_REQUEST",
      })
    }

    await writeFile(piSettingsFile(agentDir), "{broken json", "utf8")
    await expect(readPiSettings(agentDir)).rejects.toBeInstanceOf(PiSettingsError)
    await expect(readPiSettings(agentDir)).rejects.toMatchObject({
      status: 409,
      code: "INVALID_SETTINGS_JSON",
    })
  })
})

describe("resolveProviderHttpConfig", () => {
  it("读取 settings.json 中的 httpProxy 与 httpIdleTimeoutMs 并忽略无效代理", async () => {
    expect(resolveProviderHttpConfig({ agentDir })).toEqual({ timeoutMs: 300_000 })

    await patchPiSettings(agentDir, {
      httpProxy: "http://127.0.0.1:7890",
      httpIdleTimeoutMs: "disabled",
    })
    expect(resolveProviderHttpConfig({ agentDir })).toEqual({
      timeoutMs: 0,
      proxy: "http://127.0.0.1:7890",
    })

    await patchPiSettings(agentDir, { httpProxy: null, httpIdleTimeoutMs: 90_000 })
    expect(resolveProviderHttpConfig({ agentDir })).toEqual({ timeoutMs: 90_000 })

    await writeFile(
      piSettingsFile(agentDir),
      JSON.stringify({ httpProxy: "ftp://invalid" }),
      "utf8",
    )
    expect(resolveProviderHttpConfig({ agentDir })).toEqual({ timeoutMs: 300_000 })
  })
})

describe("hideThinkingBlock & modelOverrides", () => {
  it("读取和更新 hideThinkingBlock，并以 null 清回默认", async () => {
    expect((await readPiSettings(agentDir)).hideThinkingBlock).toBe(false)

    const hidden = await patchPiSettings(agentDir, { hideThinkingBlock: true })

    expect(hidden.hideThinkingBlock).toBe(true)
    expect(JSON.parse(await readFile(piSettingsFile(agentDir), "utf8")).hideThinkingBlock).toBe(
      true,
    )

    const reset = await patchPiSettings(agentDir, { hideThinkingBlock: null })

    expect(reset.hideThinkingBlock).toBe(false)
    expect(JSON.parse(await readFile(piSettingsFile(agentDir), "utf8"))).toEqual({})

    await expect(patchPiSettings(agentDir, { hideThinkingBlock: "yes" })).rejects.toMatchObject({
      status: 400,
      code: "INVALID_REQUEST",
    })
  })

  it("按模型写入、合并并清空 compaction.modelOverrides，保留全局压缩设置", async () => {
    await patchPiSettings(agentDir, {
      compaction: { enabled: false, reserveTokens: 12_000 },
    })

    await patchModelCompactionOverride(agentDir, "anthropic/claude-sonnet", {
      reserveTokens: 8_000,
      keepRecentTokens: 10_000,
    })
    await patchModelCompactionOverride(agentDir, "anthropic/claude-sonnet", {
      reserveTokens: null,
    })

    const saved = JSON.parse(await readFile(piSettingsFile(agentDir), "utf8")) as {
      compaction?: Record<string, unknown>
    }

    expect(saved.compaction).toEqual({
      enabled: false,
      reserveTokens: 12_000,
      modelOverrides: {
        "anthropic/claude-sonnet": { keepRecentTokens: 10_000 },
      },
    })

    await patchModelCompactionOverride(agentDir, "anthropic/claude-sonnet", {
      keepRecentTokens: null,
    })

    const cleared = JSON.parse(await readFile(piSettingsFile(agentDir), "utf8")) as {
      compaction?: Record<string, unknown>
    }

    expect(cleared.compaction).toEqual({ enabled: false, reserveTokens: 12_000 })
  })
})
