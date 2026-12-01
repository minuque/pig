<template>
  <Story title="FlowNumber">
    <Variant title="Interactive">
      <div class="demo-row">
        <Button size="s" variant="secondary" @click="count += 137">Add tokens</Button>
        <FlowNumber :value="count" :format="(value) => `${value} tokens`" class="demo-flow" />
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button } from "@pig/ui/button"
import { FlowNumber } from "@pig/ui/flow-number"

const count = ref(1024)
</script>

<style scoped>
.demo-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.demo-flow {
  color: var(--fg);
  font-size: var(--text-body);
}
</style>
