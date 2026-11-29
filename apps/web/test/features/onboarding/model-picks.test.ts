import { describe, expect, it } from "vitest"
import type { ProviderView } from "@/types/common-type.js"
import { modelPickGroups } from "@features/onboarding/lib/model-picks.js"

function provider(
  id: string,
  configured: boolean,
  source: ProviderView["status"]["source"],
  models: { id: string; enabled: boolean }[],
): ProviderView {
  return {
    id,
    name: id,
    kind: "builtin",
    capabilities: { apiKey: true, oauth: false, ambient: false },
    status: { configured, source, hint: null },
    models: models.map((model) => ({
      ...model,
      name: model.id,
      reasoning: false,
      contextWindow: 0,
      maxTokens: 0,
    })),
  }
}

describe("modelPickGroups", () => {
  it("只列已连接供应商里开放的模型，默认模型所在组排在最前", () => {
    const groups = modelPickGroups(
      [
        provider("openai", true, "environment", [
          { id: "gpt-5", enabled: true },
          { id: "gpt-4o", enabled: false },
        ]),
        provider("google", false, null, [{ id: "gemini", enabled: true }]),
        provider("anthropic", true, "stored", [{ id: "sonnet", enabled: true }]),
      ],
      { provider: "anthropic", id: "sonnet" },
    )

    expect(groups.map((group) => [group.provider, group.source])).toEqual([
      ["anthropic", "app"],
      ["openai", "environment"],
    ])
    expect(groups[0]!.picks[0]).toMatchObject({ key: "anthropic/sonnet", isDefault: true })
    expect(groups[1]!.picks.map((pick) => pick.key)).toEqual(["openai/gpt-5"])
  })
})
