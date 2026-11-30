<template>
  <section ref="paneRoot" class="pane">
    <section class="group">
      <h2 class="group-title">{{ t("settings.interface") }}</h2>

      <CardList>
        <CardRow id="setting-user-name" class="row">
          <div class="copy">
            <div class="title">
              <h3 class="label">{{ t("settings.userName") }}</h3>

              <SettingReset
                v-if="userName.trim() !== DEFAULTS.userName"
                @reset="setUserName(DEFAULTS.userName)"
              />
            </div>

            <p class="desc">{{ t("settings.userNameHint") }}</p>
          </div>

          <TextFieldRoot
            :model-value="userName"
            class="setting-select"
            placeholder="Pig"
            :aria-label="t('settings.userName')"
            @update:model-value="setUserName"
          />
        </CardRow>

        <CardRow id="setting-language" class="row">
          <div class="copy">
            <h3 class="label">{{ t("settings.language") }}</h3>
            <p class="desc">{{ t("settings.languageHint") }}</p>
          </div>

          <Select :model-value="locale" @update:model-value="onLocale">
            <SelectTrigger class="setting-select" :aria-label="t('settings.language')">
              {{ localeLabel }}
            </SelectTrigger>

            <SelectContent>
              <SelectItem v-for="option in locales" :key="option.id" :value="option.id">
                {{ option.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardRow>
      </CardList>
    </section>

    <section class="group">
      <h2 class="group-title">{{ t("settings.models.title") }}</h2>

      <CardList>
        <CardRow id="setting-default-model" class="row">
          <div class="copy">
            <h3 class="label">{{ t("settings.models.defaultModel") }}</h3>
            <p class="desc">{{ t("settings.models.defaultModelTip") }}</p>
          </div>

          <Select
            :model-value="current?.key ?? null"
            :disabled="!options.length"
            @update:model-value="onModel"
          >
            <SelectTrigger
              class="model-select"
              :placeholder="t('settings.models.defaultModelPlaceholder')"
              :aria-label="t('settings.models.defaultModel')"
            >
              <span v-if="current" class="selected-model">
                <VendorMark
                  :vendor="current.provider.id"
                  :name="current.provider.name"
                  :size="14"
                />
                <span class="selected-model-name">{{ current.model.name }}</span>
              </span>
            </SelectTrigger>

            <SelectContent>
              <SelectGroup v-for="group in grouped" :key="group.provider.id">
                <SelectLabel>{{ group.provider.name }}</SelectLabel>

                <SelectItem
                  v-for="option in group.options"
                  :key="option.key"
                  :value="option.key"
                  :label="option.model.name"
                >
                  <VendorMark
                    :vendor="option.provider.id"
                    :name="option.provider.name"
                    :size="14"
                  />
                  {{ option.model.name }}
                </SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </CardRow>

        <CardRow id="setting-default-thinking" class="row">
          <div class="copy">
            <div class="title">
              <h3 class="label">{{ t("settings.models.defaultThinking") }}</h3>
              <SettingTip
                v-if="current && !current.model.reasoning"
                :text="t('settings.models.reasoningUnsupported')"
              />
            </div>

            <p class="desc">{{ t("settings.models.defaultThinkingHint") }}</p>
          </div>

          <Select
            :model-value="defaultModel?.thinkingLevel ?? null"
            :disabled="!current"
            @update:model-value="onThinking"
          >
            <SelectTrigger
              class="setting-select"
              :aria-label="t('settings.models.defaultThinking')"
            >
              <template v-if="defaultModel?.thinkingLevel">
                {{ formatThinkingLevel(defaultModel.thinkingLevel) }}
              </template>
            </SelectTrigger>

            <SelectContent>
              <SelectItem
                v-for="level in THINKING_LEVELS"
                :key="level"
                :value="level"
                :disabled="level !== 'off' && current?.model.reasoning === false"
              >
                {{ formatThinkingLevel(level) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </CardRow>
      </CardList>
    </section>

    <Banner v-if="piError && !piSettings" color="danger" variant="surface">
      <div class="pi-error-banner">
        <span>{{ t("settings.pi.loadFailed") }} · {{ piError }}</span>
        <RetryButton size="s" :action="refreshPiSettings" />
      </div>
    </Banner>

    <template v-if="piSettings">
      <GeneralPiSection :settings="piSettings" :saving="piSaving" :update="updatePiSettings" />

      <GeneralAdvanced
        v-model:open="advancedOpen"
        :settings="piSettings"
        :saving="piSaving"
        :update="updatePiSettings"
        @expanded="onAdvancedExpanded"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, ref, useTemplateRef, watch } from "vue"
import { errorMessage } from "@client/http.js"
import { DEFAULT_PREFERENCES as DEFAULTS } from "@client/preferences.js"
import RetryButton from "@components/empty/RetryButton.vue"
import VendorMark from "@components/icons/VendorMark.vue"
import GeneralAdvanced from "@features/settings/components/GeneralAdvanced.vue"
import GeneralPiSection from "@features/settings/components/GeneralPiSection.vue"
import SettingReset from "@features/settings/components/SettingReset.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import { usePiSettings } from "@features/settings/hooks/use-pi-settings.js"
import { useProviders } from "@features/settings/hooks/use-providers.js"
import { SETTINGS_REVEAL } from "@features/settings/hooks/use-settings-dialog.js"
import { useGeneralPrefs, type UiLocale } from "@features/settings/index.js"
import {
  defaultModelKey,
  defaultModelOptions,
  THINKING_LEVELS,
} from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { CardList, CardRow } from "@pig/ui/card"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@pig/ui/select"
import { TextFieldRoot } from "@pig/ui/text-field"
import { toastStatus } from "@pig/ui/toast"
import { formatThinkingLevel } from "@utils/thinking-level.js"
import type { DefaultModelPatch, ProviderView, ThinkingLevel } from "@/types/common-type.js"
import type { DefaultModelOption } from "@/types/provider-type.js"

const props = defineProps<{ refreshModels?: (() => Promise<void>) | undefined }>()
const { t } = useI18n()
const { locale, userName, setUserName, setLocale } = useGeneralPrefs()
const { providers, defaultModel, updateDefaultModel } = useProviders()
const {
  settings: piSettings,
  saving: piSaving,
  error: piError,
  refresh: refreshPiSettings,
  update: updatePiSettings,
} = usePiSettings()
const reveal = inject(SETTINGS_REVEAL, undefined)
const paneRoot = useTemplateRef<HTMLElement>("paneRoot")
const advancedOpen = ref(false)
const pendingRevealId = ref<string>()

function flashElement(el: HTMLElement) {
  el.scrollIntoView({ block: "center" })
  el.classList.remove("is-settings-flash")
  void el.offsetWidth
  el.classList.add("is-settings-flash")
  el.addEventListener("animationend", () => el.classList.remove("is-settings-flash"), {
    once: true,
  })
}

watch(
  [() => reveal?.value, piSettings],
  async ([target, loaded]) => {
    if (!target || !loaded) return
    const wasClosed = Boolean(target.advanced) && !advancedOpen.value

    if (target.advanced) {
      pendingRevealId.value = wasClosed ? target.id : undefined
      advancedOpen.value = true
    }

    if (reveal) reveal.value = undefined

    if (wasClosed) return
    await nextTick()
    await nextTick()
    const el = paneRoot.value?.querySelector<HTMLElement>(`#${target.id}`)

    if (el) flashElement(el)
  },
  { immediate: true },
)

async function onAdvancedExpanded() {
  const id = pendingRevealId.value

  if (!id) return
  pendingRevealId.value = undefined
  await nextTick()
  const el = paneRoot.value?.querySelector<HTMLElement>(`#${id}`)

  if (el) flashElement(el)
}

function onLocale(value: string) {
  setLocale(value as UiLocale)
}

const locales = computed<{ id: UiLocale; label: string }[]>(() => [
  { id: "en", label: "English" },
  { id: "zh-CN", label: t("settings.zhCN") },
])
const localeLabel = computed(
  () => locales.value.find((option) => option.id === locale.value)?.label ?? "",
)
const options = computed(() => defaultModelOptions(providers.value))
const grouped = computed(() => {
  const groups = new Map<string, { provider: ProviderView; options: DefaultModelOption[] }>()

  for (const option of options.value) {
    const group = groups.get(option.provider.id) ?? { provider: option.provider, options: [] }

    group.options.push(option)
    groups.set(option.provider.id, group)
  }

  return [...groups.values()]
})
const current = computed(() => {
  const model = defaultModel.value

  if (!model) return undefined

  const key = defaultModelKey(model.provider, model.id)
  return options.value.find((option) => option.key === key)
})

async function applyDefaultModel(patch: DefaultModelPatch) {
  try {
    await updateDefaultModel(patch)
    await props.refreshModels?.()
  } catch (cause) {
    toastStatus(errorMessage(cause), { tone: "error" })
  }
}

function onModel(value: unknown) {
  const option = options.value.find((item) => item.key === value)

  if (!option || option.key === current.value?.key) return

  const level = defaultModel.value?.thinkingLevel
  void applyDefaultModel({
    provider: option.provider.id,
    modelId: option.model.id,
    ...(!option.model.reasoning && level && level !== "off" ? { thinkingLevel: "off" } : {}),
  })
}

function onThinking(value: unknown) {
  if (!current.value || value === defaultModel.value?.thinkingLevel) return
  void applyDefaultModel({
    provider: current.value.provider.id,
    modelId: current.value.model.id,
    thinkingLevel: value as ThinkingLevel,
  })
}
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.setting-select {
  inline-size: 10rem;
}

.pi-error-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}

.model-select {
  inline-size: 16rem;
  max-inline-size: 100%;
}

.selected-model {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  min-width: 0;
}

.selected-model > :first-child {
  flex: none;
}

.selected-model-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
