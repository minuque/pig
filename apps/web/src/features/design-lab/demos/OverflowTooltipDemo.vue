<template>
  <Story title="OverflowTooltip">
    <Variant title="Truncated">
      <div class="box">
        <OverflowTooltip
          class="ellipsis"
          text="Long session title that exceeds the container width and reveals full text on hover"
        />
      </div>
    </Variant>

    <Variant title="Fits container">
      <div class="box">
        <OverflowTooltip class="ellipsis" text="Short title" />
      </div>
    </Variant>

    <Variant title="Always">
      <div class="box">
        <OverflowTooltip
          always
          class="ellipsis"
          text="Short label with always"
          content="Custom tooltip content shown even without overflow"
        />
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { OverflowTooltip } from "@pig/ui/tooltip"
</script>

<style scoped>
.box {
  max-inline-size: 180px;
  color: var(--fg);
  font-size: var(--text-body);
}

.ellipsis {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
