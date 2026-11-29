<template>
  <Button
    class="onboarding-primary"
    variant="solid"
    color="neutral"
    :loading="loading"
    @click="emit('click')"
    @pointerenter="emit('point', true)"
    @pointerleave="emit('point', false)"
    @focus="emit('point', true)"
    @blur="emit('point', false)"
  >
    <slot />
    <kbd class="onboarding-kbd" aria-hidden="true" :data-pressed="pressed || undefined">
      <CornerDownLeftIcon :size="12" />
    </kbd>
  </Button>
</template>

<script setup lang="ts">
import { CornerDownLeftIcon } from "@lucide/vue"
import { Button } from "@pig/ui/button"

defineProps<{ pressed?: boolean; loading?: boolean }>()
const emit = defineEmits<{ click: []; point: [pointing: boolean] }>()
</script>
