<template>
  <footer class="onboarding-actions">
    <BackButton @click="emit('back')" />
    <Button variant="solid" @click="emit('next')">{{ t("onboarding.next") }}</Button>
  </footer>
</template>

<script setup lang="ts">
import { Button } from "@pig/ui/button"
import { useI18n } from "@i18n/index.js"
import BackButton from "./BackButton.vue"

const emit = defineEmits<{ back: []; next: [] }>()
const { t } = useI18n()
</script>
