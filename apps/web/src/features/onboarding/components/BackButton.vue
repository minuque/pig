<template>
  <Button class="onboarding-ghost" variant="ghost" color="neutral" @click="emit('click')">
    <ArrowLeftIcon :size="14" aria-hidden="true" />
    {{ t("onboarding.back") }}
  </Button>
</template>

<script setup lang="ts">
import { ArrowLeftIcon } from "@lucide/vue"
import { Button } from "@pig/ui/button"
import { useI18n } from "@i18n/index.js"

const emit = defineEmits<{ click: [] }>()
const { t } = useI18n()
</script>
