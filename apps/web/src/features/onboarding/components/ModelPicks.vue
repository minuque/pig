<template>
  <div class="onboarding-pick">
    <section
      v-if="loading"
      class="onboarding-pick-group"
      role="status"
      :aria-label="t('onboarding.modelsLoading')"
    >
      <h2 class="onboarding-pick-title" aria-hidden="true">
        <Skeleton loading width="112px" height="14px" />
      </h2>

      <ul class="onboarding-picks" aria-hidden="true">
        <li v-for="row in 4" :key="row" class="onboarding-pick-row">
          <Skeleton loading width="14px" height="14px" />
          <Skeleton loading width="16px" height="16px" />
          <Skeleton loading :width="`${[88, 52, 72][row % 3]}px`" height="14px" />
        </li>
      </ul>
    </section>
    <p v-else-if="error" class="onboarding-pick-note" role="alert">{{ error }}</p>
    <p v-else-if="!groups.length" class="onboarding-pick-note">{{ t("onboarding.modelsEmpty") }}</p>

    <section v-for="group in groups" :key="group.provider" class="onboarding-pick-group">
      <h2 class="onboarding-pick-title">
        {{ group.name }} · {{ t(`onboarding.sources.${group.source}`) }}
      </h2>
      <ul class="onboarding-picks">
        <li v-for="pick in group.picks" :key="pick.key" :data-pick="pick.key">
          <label class="onboarding-pick-row">
            <Checkbox
              size="s"
              :model-value="picked.includes(pick.key)"
              @update:model-value="emit('toggle', pick.key)"
            />
            <span class="onboarding-pick-mark">
              <VendorMark :vendor="pick.provider" :size="16" />
            </span>
            <span class="onboarding-pick-name">{{ pick.name }}</span>
            <Badge v-if="pick.isDefault" size="s" variant="soft" color="neutral">
              {{ t("onboarding.defaultModel") }}
            </Badge>
          </label>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Badge } from "@pig/ui/badge"
import { Checkbox } from "@pig/ui/checkbox"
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
