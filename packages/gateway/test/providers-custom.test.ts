import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SettingsManager } from "@earendil-works/pi-coding-agent"
import Gateway from "../src/index.js"
import { ProviderService } from "../src/pi/provider-service.js"
import type { CustomProviderInput } from "@pig/protocol"

const input = (overrides: Partial<CustomProviderInput> = {}): CustomProviderInput => ({
  id: "ollama",
  name: "本地 Ollama",
  baseUrl: "http://localhost:11434/v1",
  api: "openai-completions",
  models: [{ id: "llama3.1:8b", name: "Llama 3.1 8B", contextWindow: 128_000 }],
  ...overrides,
})

function customRuntime() {
  const refresh = vi.fn(async () => ({ aborted: false, errors: new Map() }))
  const provider = {
    id: "ollama",
    name: "本地 Ollama",
    auth: {},
    getModels: () => [] as Array<Record<string, unknown>>,
  }
  return {
    refresh,
    getAvailable: async () => [],
    getProvider: (id: string) => (id === "ollama" ? provider : undefined),
    getProviders: () => [provider],
    getProviderAuthStatus: () => ({ configured: false }),
  }
}

let tempDir: string | undefined
let gateway: Gateway | undefined

afterEach(async () => {
  await gateway?.stop()
  gateway = undefined

  if (tempDir) await rm(tempDir, { recursive: true, force: true, maxRetries: 5 })
  tempDir = undefined
})

async function paths() {
  tempDir = await mkdtemp(join(tmpdir(), "pig-custom-"))
  const agentDir = join(tempDir, "agent")

  await mkdir(agentDir, { recursive: true })
  return { agentDir, modelsPath: join(agentDir, "models.json") }
}

describe("ProviderService custom providers", () => {
  it("保存后写入 providers[id] 并刷新该供应商", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await providers.saveCustom(input())

    const saved = JSON.parse(await readFile(modelsPath, "utf-8")) as {
      providers: Record<string, Record<string, unknown>>
    }

    expect(saved.providers.ollama).toMatchObject({
      name: "本地 Ollama",
      baseUrl: "http://localhost:11434/v1",
      api: "openai-completions",
      models: [{ id: "llama3.1:8b", name: "Llama 3.1 8B", contextWindow: 128_000 }],
    })
    expect(fake.refresh).toHaveBeenCalledWith({ providers: ["ollama"], allowNetwork: true })
  })

  it("保存时保留已有模型的未知字段", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await writeFile(
      modelsPath,
      JSON.stringify({
        providers: {
          ollama: {
            name: "本地 Ollama",
            api: "openai-completions",
            baseUrl: "http://localhost:11434/v1",
            models: [
              {
                id: "llama3.1:8b",
                name: "Llama 3.1 8B",
                cost: { input: 0.2, output: 0.4 },
                compat: { thinking: false },
              },
            ],
          },
        },
      }),
    )

    await providers.saveCustom(
      input({ models: [{ id: "llama3.1:8b", name: "Llama 3.1 8B (本地)" }] }),
    )

    const saved = JSON.parse(await readFile(modelsPath, "utf-8")) as {
      providers: Record<string, { models: Array<Record<string, unknown>> }>
    }

    expect(saved.providers.ollama?.models).toEqual([
      {
        id: "llama3.1:8b",
        name: "Llama 3.1 8B (本地)",
        cost: { input: 0.2, output: 0.4 },
        compat: { thinking: false },
      },
    ])
  })

  it("请求头、鉴权头、思考格式与单价可写可清，未知 compat 字段保留", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await writeFile(
      modelsPath,
      JSON.stringify({
        providers: {
          ollama: {
            name: "本地 Ollama",
            api: "openai-completions",
            compat: { supportsStore: false },
            models: [{ id: "llama3.1:8b", cost: { input: 1, output: 2, cacheRead: 0.5 } }],
          },
        },
      }),
    )

    await providers.saveCustom(
      input({
        headers: { "x-team": "pig" },
        authHeader: true,
        compat: { thinkingFormat: "qwen" },
        models: [
          {
            id: "llama3.1:8b",
            reasoning: true,
            contextWindow: 128_000,
            cost: { input: 3, output: 4 },
          },
        ],
      }),
    )

    const read = async () =>
      (
        JSON.parse(await readFile(modelsPath, "utf-8")) as {
          providers: Record<string, Record<string, unknown>>
        }
      ).providers.ollama

    expect(await read()).toMatchObject({
      headers: { "x-team": "pig" },
      authHeader: true,
      compat: { supportsStore: false, thinkingFormat: "qwen" },
      models: [
        {
          id: "llama3.1:8b",
          reasoning: true,
          contextWindow: 128_000,
          cost: { input: 3, output: 4, cacheRead: 0.5, cacheWrite: 0 },
        },
      ],
    })

    const { providers: views } = await providers.listProviders()

    expect(views[0]).toMatchObject({
      headers: { "x-team": "pig" },
      authHeader: true,
      compat: { thinkingFormat: "qwen" },
    })

    await providers.saveCustom(
      input({
        headers: null,
        authHeader: false,
        compat: { thinkingFormat: null },
        models: [
          {
            id: "llama3.1:8b",
            cost: null,
            reasoning: false,
            contextWindow: null,
          },
        ],
      }),
    )
    const cleared = await read()

    expect(cleared?.headers).toBeUndefined()
    expect(cleared?.authHeader).toBeUndefined()
    expect(cleared?.compat).toEqual({ supportsStore: false })
    expect(cleared?.models).toEqual([{ id: "llama3.1:8b" }])
  })

  it("设置默认模型与思考档位，未知模型 404，缺字段 400", async () => {
    const { agentDir } = await paths()
    const settings = SettingsManager.inMemory()
    const fake = {
      ...customRuntime(),
      getModel: (provider: string, id: string) =>
        provider === "ollama" && id === "llama3.1:8b" ? { id } : undefined,
    }
    const onCatalogChange = vi.fn()
    const providers = new ProviderService({
      runtime: async () => fake,
      agentDir,
      settings,
      onCatalogChange,
    } as never)

    await expect(
      providers.setDefaultModel({
        provider: "ollama",
        modelId: "llama3.1:8b",
        thinkingLevel: "high",
      }),
    ).resolves.toEqual({
      defaultModel: { provider: "ollama", id: "llama3.1:8b", thinkingLevel: "high" },
    })
    expect(onCatalogChange).toHaveBeenCalledTimes(1)
    await expect(providers.setDefaultModel({ thinkingLevel: "low" })).resolves.toEqual({
      defaultModel: { provider: "ollama", id: "llama3.1:8b", thinkingLevel: "low" },
    })
    await expect(
      providers.setDefaultModel({ provider: "ollama", modelId: "missing" }),
    ).rejects.toMatchObject({ status: 404 })
    await expect(providers.setDefaultModel({ provider: "ollama" })).rejects.toMatchObject({
      status: 400,
    })
  })

  it("refreshAll 允许走网络拉取模型目录", async () => {
    const { agentDir } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await providers.refreshAll()

    expect(fake.refresh).toHaveBeenCalledWith({ allowNetwork: true })
  })

  it("apiKey 留空保留旧值，新值覆盖", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await providers.saveCustom(input({ apiKey: "old-key" }))
    await providers.saveCustom(input({ apiKey: "" }))

    let saved = JSON.parse(await readFile(modelsPath, "utf-8")) as {
      providers: Record<string, Record<string, unknown>>
    }

    expect(saved.providers.ollama?.apiKey).toBe("old-key")

    await providers.saveCustom(input({ apiKey: "new-key" }))
    saved = JSON.parse(await readFile(modelsPath, "utf-8")) as typeof saved

    expect(saved.providers.ollama?.apiKey).toBe("new-key")
  })

  it("损坏的 models.json 拒绝写入并保留原文件", async () => {
    const { agentDir, modelsPath } = await paths()
    const contents = "{ broken"

    await writeFile(modelsPath, contents)

    const providers = new ProviderService({
      runtime: async () => customRuntime(),
      agentDir,
    } as never)

    await expect(providers.saveCustom(input())).rejects.toMatchObject({ status: 409 })
    expect(await readFile(modelsPath, "utf-8")).toBe(contents)
  })

  it("删除供应商后刷新，未知供应商 404", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    const providers = new ProviderService({ runtime: async () => fake, agentDir } as never)

    await providers.saveCustom(input())
    await providers.deleteCustom("ollama")

    const saved = JSON.parse(await readFile(modelsPath, "utf-8")) as {
      providers: Record<string, unknown>
    }

    expect(saved.providers).toEqual({})
    expect(fake.refresh).toHaveBeenCalledTimes(2)
    await expect(providers.deleteCustom("missing")).rejects.toMatchObject({ status: 404 })
  })
})

describe("custom provider routes", () => {
  it("PUT 与 DELETE 走同一存储并刷新", async () => {
    const { agentDir, modelsPath } = await paths()
    const fake = customRuntime()
    gateway = new Gateway({
      createRuntime: async () => fake as never,
      sessionDir: join(tempDir!, "sessions"),
      agentDir,
    })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const headers = {
      authorization: gateway.authorizationHeader(),
      "content-type": "application/json",
    }
    const put = await fetch(`${base}/api/v1/platform/providers/custom/ollama`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        name: "本地 Ollama",
        baseUrl: "http://localhost:11434/v1",
        api: "openai-completions",
        models: [{ id: "llama3.1:8b" }],
      }),
    })

    expect(put.status).toBe(200)
    expect(fake.refresh).toHaveBeenCalledWith({ providers: ["ollama"], allowNetwork: true })

    const saved = JSON.parse(await readFile(modelsPath, "utf-8")) as {
      providers: Record<string, unknown>
    }

    expect(saved.providers.ollama).toMatchObject({ name: "本地 Ollama" })

    const removed = await fetch(`${base}/api/v1/platform/providers/custom/ollama`, {
      method: "DELETE",
      headers,
    })

    expect(removed.status).toBe(200)
    expect(fake.refresh).toHaveBeenCalledTimes(2)
  })

  it("损坏的文件回 409", async () => {
    const { agentDir, modelsPath } = await paths()

    await writeFile(modelsPath, "{ broken")

    gateway = new Gateway({
      createRuntime: async () => customRuntime() as never,
      sessionDir: join(tempDir!, "sessions"),
      agentDir,
    })
    const base = `http://127.0.0.1:${await gateway.start()}`
    const authorization = gateway.authorizationHeader()
    const response = await fetch(`${base}/api/v1/platform/providers/custom/ollama`, {
      method: "PUT",
      headers: {
        authorization,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        name: "本地 Ollama",
        api: "openai-completions",
        models: [{ id: "llama3.1:8b" }],
      }),
    })

    expect(response.status).toBe(409)
  })
})
