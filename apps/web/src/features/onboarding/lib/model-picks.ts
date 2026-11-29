import type { DefaultModelView, ProviderView } from "@/types/common-type.js"

export type ModelSource = "app" | "environment" | "modelsJson" | "none"

export interface ModelPick {
  key: string
  provider: string
  id: string
  name: string
  isDefault: boolean
}

export interface ModelPickGroup {
  provider: string
  name: string
  source: ModelSource
  picks: ModelPick[]
}

function sourceOf(source: ProviderView["status"]["source"]): ModelSource {
  if (source === "stored" || source === "runtime") return "app"

  if (source === "environment") return "environment"

  if (source === "models_json_key" || source === "models_json_command") return "modelsJson"
  return "none"
}

export function modelPickGroups(
  providers: readonly ProviderView[],
  defaultModel: DefaultModelView | null,
): ModelPickGroup[] {
  const groups = providers
    .filter((provider) => provider.status.configured)
    .map((provider) => ({
      provider: provider.id,
      name: provider.name,
      source: sourceOf(provider.status.source),
      picks: provider.models
        .filter((model) => model.enabled)
        .map((model) => ({
          key: `${provider.id}/${model.id}`,
          provider: provider.id,
          id: model.id,
          name: model.name || model.id,
          isDefault: defaultModel?.provider === provider.id && defaultModel.id === model.id,
        })),
    }))
    .filter((group) => group.picks.length > 0)
  return groups.sort(
    (a, b) =>
      Number(b.picks.some((pick) => pick.isDefault)) -
      Number(a.picks.some((pick) => pick.isDefault)),
  )
}
