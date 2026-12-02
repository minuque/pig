<template>
  <div class="startup-gate" :inert="visible && !settled">
    <slot />
  </div>

  <StartupOverlay v-if="visible" :dismiss="settled" @finished="onFinished" />
</template>

<script setup lang="ts">
import { onMounted } from "vue"
import StartupOverlay from "@features/startup/components/StartupOverlay.vue"
import { useStartupSequence } from "@features/startup/hooks/use-startup-sequence.js"

const props = defineProps<{
  connect: () => Promise<unknown>
  initialize: () => Promise<unknown>
}>()
const emit = defineEmits<{ finished: [] }>()
const { visible, settled, finish, start } = useStartupSequence(props)

function onFinished() {
  finish()
  emit("finished")
}

onMounted(() => {
  void start()
})
</script>

<style scoped>
.startup-gate {
  height: 100%;
}
</style>
