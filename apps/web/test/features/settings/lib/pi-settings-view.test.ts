import { describe, expect, it } from "vitest"

import {
  buildAdvancedFields,
  createEmptyDrafts,
  resolveFieldCommit,
  syncAdvancedDrafts,
} from "@features/settings/lib/pi-settings-advanced.js"
import { piSettingsSearchEntries } from "@features/settings/lib/pi-settings-search.js"
import {
  formatTimeoutInput,
  isDefaultToolsCustom,
  parseCustomToolsInput,
  parseNonNegativeInt,
  parseTimeoutInput,
  PI_SETTINGS_DEFAULTS,
  toggleBuiltinTool,
  validateHttpProxy,
} from "@features/settings/lib/pi-settings-view.js"
import type { PiSettingsView } from "@/types/common-type.js"

const baseSettings: PiSettingsView = {
  file: "~/.pi/agent/settings.json",
  defaultShellPath: "/bin/bash",
  ...PI_SETTINGS_DEFAULTS,
}

const identityT = (key: string) => key

describe("pi-settings-view", () => {
  it("解析非负整数和超时输入", () => {
    expect(parseNonNegativeInt("")).toEqual({ ok: true, value: null })
    expect(parseNonNegativeInt("0")).toEqual({ ok: true, value: 0 })
    expect(parseNonNegativeInt("16384")).toEqual({ ok: true, value: 16384 })
    expect(parseNonNegativeInt("-1")).toEqual({ ok: false })
    expect(parseNonNegativeInt("1.5")).toEqual({ ok: false })

    expect(parseTimeoutInput("")).toEqual({ ok: true, value: null })
    expect(parseTimeoutInput("0")).toEqual({ ok: true, value: "disabled" })
    expect(parseTimeoutInput("DISABLED")).toEqual({ ok: true, value: "disabled" })
    expect(parseTimeoutInput("30000")).toEqual({ ok: true, value: 30000 })
    expect(parseTimeoutInput("-5")).toEqual({ ok: false })
    expect(formatTimeoutInput("disabled")).toBe("disabled")
    expect(formatTimeoutInput(15000)).toBe("15000")
  })

  it("校验 httpProxy 地址", () => {
    expect(validateHttpProxy("")).toBe(true)
    expect(validateHttpProxy("http://127.0.0.1:7890")).toBe(true)
    expect(validateHttpProxy("https://proxy.example.com:8443")).toBe(true)
    expect(validateHttpProxy("socks5://127.0.0.1:1080")).toBe(false)
    expect(validateHttpProxy("not a url")).toBe(false)
  })

  it("切换默认工具并在恢复默认四件套时归 null", () => {
    const added = toggleBuiltinTool(null, "codemode", true)

    expect(added).toEqual(["read", "bash", "edit", "write", "codemode"])
    expect(toggleBuiltinTool(added, "codemode", false)).toBeNull()
    expect(toggleBuiltinTool(null, "bash", false)).toEqual(["read", "edit", "write"])

    expect(isDefaultToolsCustom(null)).toBe(false)
    expect(isDefaultToolsCustom(["read", "codemode"])).toBe(false)
    expect(isDefaultToolsCustom(["+codemode"])).toBe(true)
    expect(isDefaultToolsCustom(["custom_tool"])).toBe(true)

    expect(parseCustomToolsInput("  ")).toBeNull()
    expect(parseCustomToolsInput("+codemode, -bash, +codemode")).toEqual(["+codemode", "-bash"])
  })
})

describe("pi-settings-search & pi-settings-advanced", () => {
  it("输出直出和高级折叠区搜索项", () => {
    const entries = piSettingsSearchEntries(identityT)

    expect(entries.find((e) => e.id === "setting-http-proxy")?.advanced).toBeUndefined()
    for (const id of [
      "setting-compaction-enabled",
      "setting-steering-mode",
      "setting-cache-warming",
      "setting-images-auto-resize",
      "setting-images-block",
      "setting-transport",
      "setting-shell-path",
      "setting-default-tools",
    ]) {
      expect(entries.find((e) => e.id === id)?.advanced).toBe(true)
    }
    expect(entries.find((e) => e.id === "setting-install-telemetry")).toBeUndefined()
  })

  it("显示具体默认值 placeholder 并根据当前设置动态更新", () => {
    let current: PiSettingsView = baseSettings
    const read = () => current

    expect(buildAdvancedFields(read, identityT).retry[5]?.placeholder).toBe("300000")
    expect(buildAdvancedFields(read, identityT).shell[0]?.placeholder).toBe("/bin/bash")
    expect(buildAdvancedFields(read, identityT).shell[1]?.placeholder).toBe(
      "settings.pi.nonePlaceholder",
    )

    current = { ...baseSettings, httpIdleTimeoutMs: 90_000, defaultShellPath: null }
    expect(buildAdvancedFields(read, identityT).retry[5]?.placeholder).toBe("90000")
    expect(buildAdvancedFields(read, identityT).shell[0]?.placeholder).toBe(
      "settings.pi.systemDefaultPlaceholder",
    )

    current = { ...baseSettings, httpIdleTimeoutMs: "disabled" }
    expect(buildAdvancedFields(read, identityT).retry[5]?.placeholder).toBe("disabled")
  })

  it("同步草稿并在无变更或非法输入时正确短路/报错", () => {
    const drafts = createEmptyDrafts()
    let current: PiSettingsView = baseSettings

    syncAdvancedDrafts(drafts, current)
    expect(drafts.compactionReserve).toBe("16384")
    expect(drafts.httpIdleTimeout).toBe("300000")

    const fields = buildAdvancedFields(() => current, identityT)
    const reserve = fields.compaction[0]!
    const timeout = fields.retry[3]!
    const shellPrefix = fields.shell[1]!

    expect(resolveFieldCommit(reserve, "16384", identityT)).toEqual({
      ok: true,
      normalized: "16384",
    })
    expect(resolveFieldCommit(reserve, "-1", identityT)).toEqual({
      ok: false,
      error: "settings.pi.invalidInt",
    })
    expect(resolveFieldCommit(reserve, "20480", identityT)).toEqual({
      ok: true,
      patch: { compaction: { reserveTokens: 20480 } },
    })

    expect(resolveFieldCommit(timeout, "bad", identityT)).toEqual({
      ok: false,
      error: "settings.pi.invalidTimeout",
    })
    expect(resolveFieldCommit(timeout, "0", identityT)).toEqual({
      ok: true,
      patch: { httpIdleTimeoutMs: "disabled" },
    })

    expect(resolveFieldCommit(shellPrefix, "alias ", identityT)).toEqual({
      ok: true,
      patch: { shellCommandPrefix: "alias " },
    })
  })
})
