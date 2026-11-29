import { computed, onMounted, ref, shallowRef, watch } from "vue"
import { errorMessage } from "@client/http.js"
import { listProviders, setDefaultModel } from "@client/platform.js"
import type { DefaultModelView, ProviderView } from "@/types/common-type.js"
import { useSettingsDialog } from "@features/settings/index.js"
import { modelPickGroups } from "@features/onboarding/lib/model-picks.js"

export function useOnboardingModels() {
  const providers = shallowRef<ProviderView[]>([])
  const defaultModel = shallowRef<DefaultModelView | null>(null)
  const loading = ref(true)
  const error = ref<string>()
  const groups = computed(() => modelPickGroups(providers.value, defaultModel.value))
  const { settingsOpen } = useSettingsDialog()

  async function load() {
    error.value = undefined

    try {
      const result = await listProviders()
      providers.value = result.providers
      defaultModel.value = result.defaultModel
    } catch (cause) {
      error.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  }

  function find(key: string) {
    return groups.value.flatMap((group) => group.picks).find((pick) => pick.key === key)
  }

  async function adoptDefault(favorites: readonly string[]) {
    const first = favorites.map(find).find((pick) => pick !== undefined)

    if (defaultModel.value || !first) return

    try {
      defaultModel.value = await setDefaultModel({ provider: first.provider, modelId: first.id })
    } catch (cause) {
      error.value = errorMessage(cause)
    }
  }

  watch(settingsOpen, (open) => {
    if (!open) void load()
  })

  onMounted(load)
  return { groups, defaultModel, loading, error, find, adoptDefault }
}
