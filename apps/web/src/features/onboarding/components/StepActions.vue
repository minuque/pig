<template>
  <footer class="onboarding-actions onboarding-actions-split">
    <BackButton @click="emit('back')" />
    <PrimaryButton :pressed="pressed" @click="emit('next')">
      {{ t("onboarding.next") }}
    </PrimaryButton>
  </footer>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import BackButton from "./BackButton.vue"
import PrimaryButton from "./PrimaryButton.vue"

defineProps<{ pressed: boolean }>()
const emit = defineEmits<{ back: []; next: [] }>()
const { t } = useI18n()
</script>
