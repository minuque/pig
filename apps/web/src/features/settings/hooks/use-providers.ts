import { computed, onMounted, ref } from "vue"

import { errorMessage } from "@client/http.js"
import { listProviders, refreshProviderCatalog, setDefaultModel } from "@client/platform.js"
import { useI18n } from "@i18n/index.js"
import { toastStatus } from "@pig/ui/toast"
import type {
  CompactionDefaultsView,
  DefaultModelPatch,
  DefaultModelView,
  ProviderListResponse,
  ProviderView,
} from "@/types/common-type.js"

export function useProviders() {
  const { t } = useI18n()
  const providers = ref<ProviderView[]>([])
  const defaultModel = ref<DefaultModelView | null>(null)
  const compactionDefaults = ref<CompactionDefaultsView>({
    reserveTokens: 16_384,
    keepRecentTokens: 20_000,
  })
  const loading = ref(false)
  const error = ref<string>()
  const selectedId = ref<string>()
  const selected = computed(() => providers.value.find((item) => item.id === selectedId.value))

  function apply(result: ProviderListResponse) {
    providers.value = result.providers
    defaultModel.value = result.defaultModel

    if (result.compactionDefaults) compactionDefaults.value = result.compactionDefaults

    if (selected.value) return

    const first =
      result.providers.find((provider) => provider.status.configured) ?? result.providers[0]
    selectedId.value = first?.id
  }

  async function refresh() {
    loading.value = true
    error.value = undefined

    try {
      apply(await listProviders())
    } catch (cause) {
      error.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  }

  async function refreshCatalog() {
    apply(await refreshProviderCatalog())
  }

  async function updateDefaultModel(patch: DefaultModelPatch) {
    const result = await setDefaultModel(patch)

    defaultModel.value = result
    toastStatus(t("settings.models.defaultModelSaved"), { tone: "success" })
    return result
  }

  function select(id: string | undefined) {
    selectedId.value = id
  }

  onMounted(refresh)
  return {
    providers,
    defaultModel,
    compactionDefaults,
    loading,
    error,
    selected,
    select,
    refresh,
    refreshCatalog,
    updateDefaultModel,
  }
}
