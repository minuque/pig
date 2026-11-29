<template>
  <Story title="Progress">
    <Variant title="Determinate">
      <div class="stack">
        <Progress class="progress" :value="value">
          <div class="head">
            <ProgressLabel class="label">Uploading attachments</ProgressLabel>
            <ProgressValue class="value" />
          </div>

          <ProgressTrack class="track">
            <ProgressIndicator class="fill" />
          </ProgressTrack>
        </Progress>

        <div class="actions">
          <Button
            v-for="preset in PRESETS"
            :key="preset"
            size="s"
            :variant="value === preset ? 'secondary' : 'outline'"
            @click="value = preset"
          >
            {{ preset }}%
          </Button>
        </div>
      </div>
    </Variant>

    <Variant title="Indeterminate">
      <div class="stack">
        <Progress class="progress" :value="null">
          <div class="head">
            <ProgressLabel class="label">Connecting to gateway</ProgressLabel>
          </div>

          <ProgressTrack class="track">
            <ProgressIndicator class="fill" />
          </ProgressTrack>
        </Progress>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button } from "@pig/ui/button"
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from "@pig/ui/progress"

const PRESETS = [0, 45, 100] as const
const value = ref(45)
</script>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  max-inline-size: 360px;
}

.progress {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--text-meta);
}

.label {
  color: var(--fg);
  font-weight: var(--font-weight-medium);
}

.value {
  color: var(--fg-secondary);
  font-variant-numeric: tabular-nums;
}

.track {
  overflow: hidden;
  block-size: 6px;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--bg-emphasis);
}

.fill {
  block-size: 100%;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--info-solid);
  transition: inline-size var(--duration-fast) linear;
}

.fill[data-indeterminate] {
  inline-size: 100%;
  background-image: linear-gradient(
    90deg,
    var(--bg-emphasis) 0%,
    var(--info-solid) 50%,
    var(--bg-emphasis) 100%
  );
  background-size: 300% 100%;
  animation: shimmer 2200ms linear infinite;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}

@media (prefers-reduced-motion: reduce) {
  .fill {
    transition: none;
  }

  .fill[data-indeterminate] {
    animation: none;
  }
}
</style>
