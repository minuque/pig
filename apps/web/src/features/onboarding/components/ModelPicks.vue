<template>
  <div class="onboarding-pick">
    <div
      v-if="loading"
      class="onboarding-picks"
      role="status"
      :aria-label="t('onboarding.modelsLoading')"
    >
      <span v-for="row in 4" :key="row" class="onboarding-pick-line" aria-hidden="true">
        <Skeleton loading width="16px" height="16px" />
        <Skeleton loading :width="`${[88, 52, 72][row % 3]}px`" height="12px" />
        <span class="onboarding-pick-wire" />
        <span />
        <span class="onboarding-pick-socket" />
      </span>
    </div>
    <p v-else-if="error" class="onboarding-pick-note" role="alert">{{ error }}</p>
    <p v-else-if="!groups.length" class="onboarding-pick-note">{{ t("onboarding.modelsEmpty") }}</p>

    <section v-for="group in groups" :key="group.provider" class="onboarding-pick-group">
      <h2 class="onboarding-pick-title">
        {{ group.name }} · {{ t(`onboarding.sources.${group.source}`) }}
      </h2>
      <ul class="onboarding-picks">
        <li
          v-for="pick in group.picks"
          :key="pick.key"
          class="onboarding-pick-row"
          :data-pick="pick.key"
          :data-added="picked.includes(pick.key) || undefined"
        >
          <label>
            <input
              class="sr-only"
              type="checkbox"
              :checked="picked.includes(pick.key)"
              @change="emit('toggle', pick.key)"
            />
            <span class="onboarding-pick-mark">
              <VendorMark :vendor="pick.provider" :size="16" />
            </span>
            <span class="onboarding-pick-name">{{ pick.name }}</span>
            <span class="onboarding-pick-wire" aria-hidden="true" />
            <span class="onboarding-pick-state">
              {{ pick.isDefault ? t("onboarding.defaultModel") : "" }}
            </span>
            <span class="onboarding-pick-socket" aria-hidden="true" />
          </label>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Skeleton } from "@pig/ui/skeleton"
import VendorMark from "@components/icons/VendorMark.vue"
import { useI18n } from "@i18n/index.js"
import type { ModelPickGroup } from "@features/onboarding/lib/model-picks.js"

defineProps<{
  loading: boolean
  error?: string | undefined
  groups: ModelPickGroup[]
  picked: string[]
}>()
const emit = defineEmits<{ toggle: [key: string] }>()
const { t } = useI18n()
</script>
