import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import Gateway from "../src/index.js"

let gateway: Gateway | undefined
let temp: string
let agentDir: string
let workspace: string
let base: string
const saved = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }

beforeEach(async () => {
  temp = await mkdtemp(join(tmpdir(), "pig-agent-config-"))
  agentDir = join(temp, "home", ".pi", "agent")
  workspace = join(temp, "ws")
  process.env.HOME = join(temp, "home")
  process.env.USERPROFILE = join(temp, "home")
  await mkdir(agentDir, { recursive: true })
  await mkdir(join(workspace, ".git"), { recursive: true })
  gateway = new Gateway({
    platformPort: {
      selectDirectory: async () => workspace,
      validateDirectory: async (path) => path,
    },
    createRuntime: async () =>
      ({
        getAvailable: async () => [],
        hasConfiguredAuth: () => false,
        getModel: (provider: string, id: string) =>
          provider === "openai" && id === "gpt-5" ? { provider, id } : undefined,
      }) as never,
    sessionDir: join(temp, "sessions"),
    agentDir,
  })
  base = `http://127.0.0.1:${await gateway.start()}`
  await call("POST", "/api/v1/platform/select-directory")
})

afterEach(async () => {
  await gateway?.stop()
  gateway = undefined
  process.env.HOME = saved.HOME
  process.env.USERPROFILE = saved.USERPROFILE
  await rm(temp, { recursive: true, force: true, maxRetries: 5 })
})

function call(method: string, path: string, body?: unknown) {
  return fetch(`${base}${path}`, {
    method,
    headers: {
      authorization: gateway?.authorizationHeader() ?? "",
      "content-type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

const scoped = (path: string, scope: string, extra: Record<string, string> = {}) =>
  `${path}?${new URLSearchParams({ scope, ...extra }).toString()}`

describe("MCP 路由", () => {
  it("未知工作区一律 403", async () => {
    const other = join(temp, "other")

    expect((await call("GET", scoped("/api/v1/platform/mcp", other))).status).toBe(403)
    expect(
      (
        await call("PUT", "/api/v1/platform/mcp/server", {
          scope: other,
          name: "x",
          config: { command: "npx" },
        })
      ).status,
    ).toBe(403)
  })

  it("工作区新增 server 后列表能读到，写进工作区 mcp.json", async () => {
    const put = await call("PUT", "/api/v1/platform/mcp/server", {
      scope: workspace,
      name: "fs",
      config: { command: "npx", args: ["fs"] },
    })

    expect(await put.json()).toEqual({ ok: true })
    const view = await (await call("GET", scoped("/api/v1/platform/mcp", workspace))).json()

    expect(view.servers.map((s: { name: string }) => s.name)).toEqual(["fs"])
    expect(JSON.parse(await readFile(join(workspace, ".pi", "mcp.json"), "utf8"))).toEqual({
      mcpServers: { fs: { command: "npx", args: ["fs"] } },
    })
  })

  it("无效配置不写入并返回原因", async () => {
    const put = await call("PUT", "/api/v1/platform/mcp/server", {
      scope: "global",
      name: "bad",
      config: { type: "sse", url: "https://x" },
    })
    const body = await put.json()

    expect(body.ok).toBe(false)
    expect(body.error).toMatch(/SSE/i)
    expect(
      (await (await call("GET", scoped("/api/v1/platform/mcp", "global"))).json()).servers,
    ).toEqual([])
  })

  it("同名条目不覆盖，除非明确要求", async () => {
    const put = (body: Record<string, unknown>) =>
      call("PUT", "/api/v1/platform/mcp/server", { scope: "global", ...body }).then((r) => r.json())

    await put({ name: "gh", config: { command: "a" } })
    await put({ name: "github", config: { command: "b" } })

    expect((await put({ name: "github", config: { command: "c" } })).ok).toBe(false)
    expect((await put({ name: "github", previousName: "gh", config: { command: "c" } })).ok).toBe(
      false,
    )
    expect(
      (await put({ name: "github", previousName: "github", config: { command: "d" } })).ok,
    ).toBe(true)
    expect((await put({ name: "github", config: { command: "e" }, overwrite: true })).ok).toBe(true)

    const servers = JSON.parse(await readFile(join(agentDir, "mcp.json"), "utf8")).mcpServers

    expect(servers).toEqual({ gh: { command: "a" }, github: { command: "e" } })
  })

  it("工作区改继承来的全局条目时写成项目覆盖，全局文件不动；全局作用域没有的条目 404", async () => {
    const globalFile = join(agentDir, "mcp.json")
    const globalText = JSON.stringify({ mcpServers: { g: { command: "npx" } } })

    await writeFile(globalFile, globalText)

    const patch = await call("PATCH", "/api/v1/platform/mcp/server", {
      scope: workspace,
      name: "g",
      toolExposure: { search: "hidden" },
    })
    const view = await (await call("GET", scoped("/api/v1/platform/mcp", workspace))).json()

    expect(patch.status).toBe(200)
    expect(view.servers).toMatchObject([
      { name: "g", override: true, config: { toolExposure: { search: "hidden" } } },
    ])
    expect(view.inherited).toEqual([])
    expect(await readFile(globalFile, "utf8")).toBe(globalText)
    expect(
      (
        await call("PATCH", "/api/v1/platform/mcp/server", {
          scope: "global",
          name: "missing",
          enabled: false,
        })
      ).status,
    ).toBe(404)
    expect(
      (
        await call("PATCH", "/api/v1/platform/mcp/server", {
          scope: workspace,
          name: "g",
          toolExposure: { search: "bogus" },
        })
      ).status,
    ).toBe(400)
  })
})

describe("Skill 设置路由", () => {
  it("改技能命令开关与自定义目录后列表读到新值，非法目录 400", async () => {
    const patch = await call("PATCH", "/api/v1/platform/skill-settings/config", {
      scope: workspace,
      enableSkillCommands: false,
      customDirs: ["../shared-skills"],
    })
    const view = await (
      await call("GET", scoped("/api/v1/platform/skill-settings", workspace))
    ).json()

    expect(patch.status).toBe(200)
    expect(view).toMatchObject({ enableSkillCommands: false, customDirs: ["../shared-skills"] })
    expect(
      (
        await call("PATCH", "/api/v1/platform/skill-settings/config", {
          scope: workspace,
          customDirs: ["-x"],
        })
      ).status,
    ).toBe(400)
  })
})

describe("Skills 路由", () => {
  async function skill(name: string) {
    const file = join(agentDir, "skills", name, "SKILL.md")

    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, `---\nname: ${name}\ndescription: about ${name}\n---\n\nbody\n`)
    return file
  }

  it("读取已知 Skill，未知路径 403", async () => {
    const file = await skill("alpha")
    const ok = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/file", "global", { path: file }),
    )
    const bad = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/file", "global", {
        path: join(agentDir, "auth.json"),
      }),
    )

    expect((await ok.json()).raw).toContain("name: alpha")
    expect(bad.status).toBe(403)
  })

  it("frontmatter 的 YAML 解析失败时不写入，带回 Pi 的报错", async () => {
    const file = await skill("alpha")
    const res = await call("PUT", "/api/v1/platform/skill-settings/file", {
      scope: "global",
      path: file,
      raw: "---\ndescription: a: b\n---\n",
    })
    const body = await res.json()

    expect(body.ok).toBe(false)
    expect(body.error).toContain("line 1")
    expect(await readFile(file, "utf8")).toContain("name: alpha")
  })

  it("新建后出现在列表里，停用后仍在且 enabled 为 false", async () => {
    const created = await call("POST", "/api/v1/platform/skill-settings", {
      scope: "global",
      name: "fresh",
      description: "新建",
    })
    const { filePath } = await created.json()

    await call("PATCH", "/api/v1/platform/skill-settings/enabled", {
      scope: "global",
      filePath,
      enabled: false,
    })

    const view = await (
      await call("GET", scoped("/api/v1/platform/skill-settings", "global"))
    ).json()

    expect(view.skills).toEqual([expect.objectContaining({ name: "fresh", enabled: false })])
  })

  it("读取 Skill 附属文件时校验归属、路径边界与存在性", async () => {
    const file = await skill("alpha")

    await mkdir(join(dirname(file), "scripts"), { recursive: true })
    await writeFile(join(dirname(file), "scripts", "check.sh"), "echo ok\n")
    await writeFile(join(agentDir, "secret.txt"), "secret")

    const ok = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/asset", "global", {
        path: file,
        file: "scripts/check.sh",
      }),
    )

    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({
      content: "echo ok\n",
      size: 8,
      binary: false,
      tooLarge: false,
    })

    const traversal = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/asset", "global", {
        path: file,
        file: "../secret.txt",
      }),
    )
    const missing = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/asset", "global", {
        path: file,
        file: "scripts/missing.sh",
      }),
    )
    const unknownSkill = await call(
      "GET",
      scoped("/api/v1/platform/skill-settings/asset", "global", {
        path: join(agentDir, "unknown", "SKILL.md"),
        file: "scripts/check.sh",
      }),
    )

    expect(traversal.status).toBe(403)
    expect(missing.status).toBe(404)
    expect(unknownSkill.status).toBe(403)
  })
})

describe("Pi 设置路由", () => {
  it("读写 Pi 全局设置并返回 400/409 错误", async () => {
    const initial = await call("GET", "/api/v1/platform/pi-settings")

    expect(initial.status).toBe(200)
    expect(await initial.json()).toMatchObject({
      file: join(agentDir, "settings.json"),
      steeringMode: "one-at-a-time",
      cacheWarming: "idle",
      transport: "auto",
      httpProxy: "",
    })

    const patched = await call("PATCH", "/api/v1/platform/pi-settings", {
      compaction: { enabled: false, reserveTokens: 12_000 },
      steeringMode: "all",
      cacheWarming: "off",
      transport: "sse",
      httpProxy: "http://127.0.0.1:7890",
      httpIdleTimeoutMs: 120_000,
      defaultTools: ["read", "bash", "codemode"],
      shellPath: "~/bin/bash",
    })

    expect(patched.status).toBe(200)
    expect(await patched.json()).toMatchObject({
      compaction: { enabled: false, reserveTokens: 12_000, keepRecentTokens: 20_000 },
      steeringMode: "all",
      cacheWarming: "off",
      transport: "sse",
      httpProxy: "http://127.0.0.1:7890",
      httpIdleTimeoutMs: 120_000,
      defaultTools: ["read", "bash", "codemode"],
      shellPath: "~/bin/bash",
    })

    const reread = await call("GET", "/api/v1/platform/pi-settings")

    expect(await reread.json()).toMatchObject({
      steeringMode: "all",
      httpProxy: "http://127.0.0.1:7890",
      httpIdleTimeoutMs: 120_000,
    })

    const bad = await call("PATCH", "/api/v1/platform/pi-settings", {
      httpProxy: "ftp://bad",
    })

    expect(bad.status).toBe(400)

    const reset = await call("PATCH", "/api/v1/platform/pi-settings", {
      httpProxy: null,
      httpIdleTimeoutMs: null,
    })

    expect(reset.status).toBe(200)

    await writeFile(join(agentDir, "settings.json"), "{bad", "utf8")
    const corrupt = await call("GET", "/api/v1/platform/pi-settings")

    expect(corrupt.status).toBe(409)
  })

  it("修改 Pi 设置后修改默认模型不会用旧缓存覆盖", async () => {
    const firstModel = await call("PUT", "/api/v1/platform/providers/default-model", {
      provider: "openai",
      modelId: "gpt-5",
      thinkingLevel: "low",
    })

    expect(firstModel.status).toBe(200)

    const patched = await call("PATCH", "/api/v1/platform/pi-settings", {
      steeringMode: "all",
    })

    expect(patched.status).toBe(200)

    const secondModel = await call("PUT", "/api/v1/platform/providers/default-model", {
      thinkingLevel: "high",
    })

    expect(secondModel.status).toBe(200)

    const disk = JSON.parse(await readFile(join(agentDir, "settings.json"), "utf8"))

    expect(disk).toMatchObject({
      defaultProvider: "openai",
      defaultModel: "gpt-5",
      defaultThinkingLevel: "high",
      steeringMode: "all",
    })
  })
})
