<template>
  <div class="default-bar">
    <div class="bar-field bar-model">
      <span class="bar-label">
        {{ t("settings.models.defaultModel") }}
        <SettingTip :text="t('settings.models.defaultModelTip')" />
      </span>

      <span class="bar-control">
        <VendorMark
          v-if="current"
          :vendor="current.provider.id"
          :name="current.provider.name"
          :size="16"
        />

        <Select
          size="s"
          :model-value="current?.key ?? null"
          :disabled="!options.length"
          @update:model-value="onModel"
        >
          <SelectTrigger
            class="bar-select"
            :placeholder="t('settings.models.defaultModelPlaceholder')"
            :aria-label="t('settings.models.defaultModel')"
          />

          <SelectContent>
            <SelectGroup v-for="group in grouped" :key="group.provider.id">
              <SelectLabel>{{ group.provider.name }}</SelectLabel>

              <SelectItem
                v-for="option in group.options"
                :key="option.key"
                :value="option.key"
                :label="option.model.name"
              >
                <VendorMark :vendor="option.provider.id" :name="option.provider.name" :size="14" />
                {{ option.model.name }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </span>
    </div>

    <div class="bar-field">
      <span class="bar-label">
        {{ t("settings.models.defaultThinking") }}
        <SettingTip
          v-if="current && !current.model.reasoning"
          :text="t('settings.models.reasoningUnsupported')"
        />
      </span>

      <Select
        size="s"
        :model-value="defaultModel?.thinkingLevel ?? null"
        :disabled="!current"
        @update:model-value="onThinking"
      >
        <SelectTrigger
          class="bar-select thinking-select"
          :aria-label="t('settings.models.defaultThinking')"
        />

        <SelectContent>
          <SelectItem
            v-for="level in THINKING_LEVELS"
            :key="level"
            :value="level"
            :disabled="level !== 'off' && current?.model.reasoning === false"
          >
            {{ level }}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue"

import VendorMark from "@components/icons/VendorMark.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import {
  defaultModelKey,
  defaultModelOptions,
  THINKING_LEVELS,
} from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
} from "@pig/ui/select"
import type {
  DefaultModelPatch,
  DefaultModelView,
  ProviderView,
  ThinkingLevel,
} from "@/types/common-type.js"
import type { DefaultModelOption } from "@/types/provider-type.js"

const props = defineProps<{ providers: ProviderView[]; defaultModel: DefaultModelView | null }>()
const emit = defineEmits<{ update: [patch: DefaultModelPatch] }>()
const { t } = useI18n()
const options = computed(() => defaultModelOptions(props.providers))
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
  const model = props.defaultModel

  if (!model) return undefined

  const key = defaultModelKey(model.provider, model.id)
  return options.value.find((option) => option.key === key)
})

function onModel(value: unknown) {
  const option = options.value.find((item) => item.key === value)

  if (!option || option.key === current.value?.key) return

  const level = props.defaultModel?.thinkingLevel
  emit("update", {
    provider: option.provider.id,
    modelId: option.model.id,
    ...(!option.model.reasoning && level && level !== "off" ? { thinkingLevel: "off" } : {}),
  })
}

function onThinking(value: unknown) {
  if (!current.value || value === props.defaultModel?.thinkingLevel) return
  emit("update", {
    provider: current.value.provider.id,
    modelId: current.value.model.id,
    thinkingLevel: value as ThinkingLevel,
  })
}
</script>

<style scoped>
.default-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-md);
  padding-block-end: var(--space-md);
  border-block-end: var(--border-width) solid var(--border-subtle);
}

.bar-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--space-2xs);
}

.bar-model {
  flex: 1;
}

.bar-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

.bar-control {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.bar-select {
  min-width: 0;
  flex: 1;
}

.thinking-select {
  width: 8rem;
}
</style>
