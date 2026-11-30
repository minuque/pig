import { describe, expect, it } from "vitest"

import type { ProviderModelView, ProviderView } from "@/types/common-type.js"
import {
  customProviderPayload,
  defaultModelOptions,
  groupProviders,
  modelMeta,
  type CustomModelDraft,
  type CustomProviderDraft,
  paramsPatchFrom,
  parseSamplingParam,
  providerSourceText,
  providerStatusBadge,
} from "@features/settings/lib/provider-view.js"

const provider = (overrides: Partial<ProviderView>): ProviderView => ({
  id: "anthropic",
  name: "Anthropic",
  kind: "builtin",
  capabilities: { apiKey: true, oauth: false, ambient: false },
  status: { configured: false, source: null, hint: null },
  models: [],
  ...overrides,
})

describe("groupProviders", () => {
  it("按已连接、内置、自定义排序，空组不出现", () => {
    const groups = groupProviders(
      [
        provider({ id: "ollama", name: "Ollama", kind: "custom" }),
        provider({ id: "openai", name: "OpenAI" }),
        provider({
          id: "anthropic",
          name: "Anthropic",
          status: { configured: true, source: "stored", hint: null },
        }),
      ],
      "",
    )

    expect(groups.map((group) => group.id)).toEqual(["connected", "builtin", "custom"])
    expect(groups.map((group) => group.providers.map((item) => item.id))).toEqual([
      ["anthropic"],
      ["openai"],
      ["ollama"],
    ])
  })

  it("已连接的自定义供应商留在已连接组", () => {
    const groups = groupProviders(
      [
        provider({
          id: "ollama",
          kind: "custom",
          status: { configured: true, source: "models_json_key", hint: null },
        }),
      ],
      "",
    )

    expect(groups).toHaveLength(1)
    expect(groups[0]?.id).toBe("connected")
  })

  it("搜索匹配名称或 id，忽略大小写与首尾空白", () => {
    const providers = [
      provider({ id: "anthropic", name: "Anthropic" }),
      provider({ id: "deepseek", name: "DeepSeek" }),
    ]

    expect(
      groupProviders(providers, "  DEEP ").flatMap((group) =>
        group.providers.map((item) => item.id),
      ),
    ).toEqual(["deepseek"])
    expect(
      groupProviders(providers, "anthropic").flatMap((group) =>
        group.providers.map((item) => item.id),
      ),
    ).toEqual(["anthropic"])
    expect(groupProviders(providers, "missing")).toEqual([])
  })
})

describe("providerSourceText", () => {
  it("把 runtime 来源归成应用内、环境变量、models.json 与未连接", () => {
    expect(providerSourceText({ configured: true, source: "stored" })).toBe("app")
    expect(providerSourceText({ configured: true, source: "runtime" })).toBe("app")
    expect(providerSourceText({ configured: true, source: "environment" })).toBe("environment")
    expect(providerSourceText({ configured: true, source: "models_json_key" })).toBe("modelsJson")
    expect(providerSourceText({ configured: true, source: "models_json_command" })).toBe(
      "modelsJson",
    )
    expect(providerSourceText({ configured: false, source: null })).toBe("none")
    expect(providerSourceText({ configured: false, source: "fallback" })).toBe("none")
  })
})

describe("providerStatusBadge", () => {
  it("只给已连接、未连接、等待授权三种状态", () => {
    expect(
      providerStatusBadge(
        provider({ status: { configured: true, source: "stored", hint: null } }),
        false,
      ),
    ).toBe("connected")
    expect(providerStatusBadge(provider({}), false)).toBe("disconnected")
    expect(providerStatusBadge(provider({}), true)).toBe("authorizing")
    expect(
      providerStatusBadge(
        provider({ status: { configured: true, source: "stored", hint: null } }),
        true,
      ),
    ).toBe("authorizing")
  })
})

describe("customProviderPayload", () => {
  const model = (overrides: Partial<CustomModelDraft> = {}): CustomModelDraft => ({
    id: "llama3",
    name: "",
    contextWindow: "",
    maxTokens: "",
    reasoning: false,
    image: false,
    costInput: "",
    costOutput: "",
    ...overrides,
  })
  const draft = (overrides: Partial<CustomProviderDraft> = {}): CustomProviderDraft => ({
    id: "ollama",
    name: "",
    baseUrl: "http://localhost:11434/v1",
    api: "openai-completions",
    apiKey: "",
    authHeader: false,
    thinkingFormat: "",
    headers: [],
    models: [model({ contextWindow: "128000", maxTokens: "8192", reasoning: true })],
    ...overrides,
  })

  it("缺 ID 或 Base URL 时给出字段", () => {
    expect(customProviderPayload(draft({ id: "  " }))).toEqual({ ok: false, field: "id" })
    expect(customProviderPayload(draft({ baseUrl: "" }))).toEqual({
      ok: false,
      field: "baseUrl",
    })
  })

  it("空 apiKey 不发送，显示名回退到 ID", () => {
    const result = customProviderPayload(draft())

    expect(result).toEqual({
      ok: true,
      payload: {
        id: "ollama",
        name: "ollama",
        baseUrl: "http://localhost:11434/v1",
        api: "openai-completions",
        authHeader: false,
        headers: null,
        compat: null,
        models: [
          {
            id: "llama3",
            name: null,
            input: ["text"],
            contextWindow: 128000,
            maxTokens: 8192,
            reasoning: true,
            cost: null,
          },
        ],
      },
    })
  })

  it("模型按 ID 去重，空 ID 丢弃，图片输入追加 image", () => {
    const result = customProviderPayload(
      draft({
        apiKey: "key",
        models: [
          model({ id: "a", name: "A", image: true }),
          model({ id: "a", name: "重复" }),
          model({ id: " ", name: "空" }),
        ],
      }),
    )

    expect(result.ok).toBe(true)

    if (!result.ok) return
    expect(result.payload.apiKey).toBe("key")
    expect(result.payload.models).toEqual([
      {
        id: "a",
        name: "A",
        input: ["text", "image"],
        reasoning: false,
        contextWindow: null,
        maxTokens: null,
        cost: null,
      },
    ])
  })

  it("请求头去掉空名称，连同 authHeader 与思考格式一起发送", () => {
    const result = customProviderPayload(
      draft({
        authHeader: true,
        thinkingFormat: "qwen",
        headers: [
          { key: " X-Org ", value: " team " },
          { key: " ", value: "ignored" },
        ],
      }),
    )

    expect(result.ok).toBe(true)

    if (!result.ok) return
    expect(result.payload.authHeader).toBe(true)
    expect(result.payload.headers).toEqual({ "X-Org": "team" })
    expect(result.payload.compat).toEqual({ thinkingFormat: "qwen" })
  })

  it("单价任填一项即发送，空项记 0，非法或负数不发送", () => {
    const costs = (costInput: string, costOutput: string) => {
      const result = customProviderPayload(draft({ models: [model({ costInput, costOutput })] }))
      return result.ok ? result.payload.models[0]?.cost : "invalid"
    }

    expect(costs("3", "15")).toEqual({ input: 3, output: 15 })
    expect(costs("0.5", "")).toEqual({ input: 0.5, output: 0 })
    expect(costs("", "")).toBeNull()
    expect(costs("-1", "2")).toBeUndefined()
    expect(costs("abc", "2")).toBeUndefined()
  })
})

describe("modelMeta", () => {
  const view = (overrides: Partial<ProviderModelView> = {}): ProviderModelView => ({
    id: "m",
    name: "M",
    reasoning: false,
    contextWindow: 128_000,
    maxTokens: 8192,
    enabled: true,
    ...overrides,
  })

  it("上下文、推理与非零单价依次拼接", () => {
    expect(modelMeta(view({ reasoning: true }))).toBe("128K · reasoning")
    expect(modelMeta(view({ cost: { input: 3, output: 15 } }))).toBe("128K · $3/$15")
    expect(modelMeta(view({ cost: { input: 0, output: 0 } }))).toBe("128K")
  })
})

describe("defaultModelOptions", () => {
  it("只列已连接供应商里开放的模型", () => {
    const models = [
      { id: "on", name: "On", reasoning: true, contextWindow: 1, maxTokens: 1, enabled: true },
      { id: "off", name: "Off", reasoning: true, contextWindow: 1, maxTokens: 1, enabled: false },
    ]
    const options = defaultModelOptions([
      provider({ id: "a", models, status: { configured: true, source: "stored", hint: null } }),
      provider({ id: "b", models }),
    ])

    expect(options.map((option) => option.key)).toEqual(["a/on"])
  })
})

describe("parseSamplingParam", () => {
  it("接受数字、布尔、null 与字符串", () => {
    expect(parseSamplingParam("1.0")).toBe(1)
    expect(parseSamplingParam("true")).toBe(true)
    expect(parseSamplingParam("null")).toBeNull()
    expect(parseSamplingParam("hello")).toBe("hello")
    expect(parseSamplingParam('"hi"')).toBe("hi")
  })

  it("拒绝对象与数组", () => {
    expect(parseSamplingParam("{}")).toBeUndefined()
    expect(parseSamplingParam("[1,2]")).toBeUndefined()
  })
})

describe("paramsPatchFrom", () => {
  it("空值给 null，合法行进 samplingParams", () => {
    expect(
      paramsPatchFrom({
        thinkingLevel: null,
        maxTokens: "",
        contextWindow: " ",
        compactionReserveTokens: "",
        compactionKeepRecentTokens: "",
        samplingParams: [],
      }),
    ).toEqual({
      ok: true,
      patch: {
        thinkingLevel: null,
        maxTokens: null,
        contextWindow: null,
        compactionReserveTokens: null,
        compactionKeepRecentTokens: null,
        samplingParams: null,
      },
    })

    expect(
      paramsPatchFrom({
        thinkingLevel: "high",
        maxTokens: "8192",
        contextWindow: "200000",
        compactionReserveTokens: "",
        compactionKeepRecentTokens: "",
        samplingParams: [
          { key: "temperature", value: "0.3" },
          { key: "", value: "1" },
          { key: "bad", value: "{}" },
        ],
      }),
    ).toEqual({
      ok: true,
      patch: {
        thinkingLevel: "high",
        maxTokens: 8192,
        contextWindow: 200000,
        compactionReserveTokens: null,
        compactionKeepRecentTokens: null,
        samplingParams: { temperature: 0.3 },
      },
    })

    expect(
      paramsPatchFrom({
        thinkingLevel: null,
        maxTokens: "",
        contextWindow: "",
        compactionReserveTokens: "0",
        compactionKeepRecentTokens: "12000",
        samplingParams: [],
      }),
    ).toEqual({
      ok: true,
      patch: {
        thinkingLevel: null,
        maxTokens: null,
        contextWindow: null,
        compactionReserveTokens: 0,
        compactionKeepRecentTokens: 12000,
        samplingParams: null,
      },
    })
  })

  it("非整数或超出规格范围时不出 patch", () => {
    const base = {
      thinkingLevel: null,
      compactionReserveTokens: "",
      compactionKeepRecentTokens: "",
      samplingParams: [],
    }

    expect(paramsPatchFrom({ ...base, maxTokens: "8,192", contextWindow: "200000" })).toEqual({
      ok: false,
      fields: ["maxTokens"],
    })
    expect(paramsPatchFrom({ ...base, maxTokens: "8192", contextWindow: "500" })).toEqual({
      ok: false,
      fields: ["contextWindow"],
    })
    expect(paramsPatchFrom({ ...base, maxTokens: "0", contextWindow: "1000" })).toEqual({
      ok: false,
      fields: ["maxTokens"],
    })
    expect(paramsPatchFrom({ ...base, maxTokens: "1000001", contextWindow: "200000" })).toEqual({
      ok: false,
      fields: ["maxTokens"],
    })
    expect(
      paramsPatchFrom({
        ...base,
        maxTokens: "",
        contextWindow: "",
        compactionReserveTokens: "-1",
        compactionKeepRecentTokens: "1.5",
      }),
    ).toEqual({
      ok: false,
      fields: ["compactionReserveTokens", "compactionKeepRecentTokens"],
    })
  })
})
