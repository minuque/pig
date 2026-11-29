<template>
  <Story title="Meter">
    <Variant title="Single value">
      <div class="stack">
        <Meter class="meter" :value="usage">
          <div class="head">
            <MeterLabel class="label">Context window</MeterLabel>
            <MeterValue class="value" />
          </div>

          <MeterTrack class="track">
            <MeterIndicator class="fill" />
          </MeterTrack>
        </Meter>

        <div class="actions">
          <Button
            v-for="preset in PRESETS"
            :key="preset"
            size="s"
            :variant="usage === preset ? 'secondary' : 'outline'"
            @click="usage = preset"
          >
            {{ preset }}%
          </Button>
        </div>
      </div>
    </Variant>

    <Variant title="Segmented">
      <div class="stack">
        <Meter class="meter" :value="74" aria-label="Context breakdown">
          <div class="head">
            <MeterLabel class="label">Context breakdown</MeterLabel>
            <MeterValue class="value" />
          </div>

          <MeterTrack class="track">
            <span v-for="seg in SEGMENTS" :key="seg.label" class="segment" :style="seg.style" />
          </MeterTrack>
        </Meter>

        <div class="legend">
          <span v-for="seg in SEGMENTS" :key="seg.label" class="legend-item">
            <span class="swatch" :style="{ background: seg.style.background }" />
            {{ seg.label }} {{ seg.style.inlineSize }}
          </span>
        </div>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button } from "@pig/ui/button"
import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@pig/ui/meter"

const PRESETS = [25, 68, 92] as const
const SEGMENTS = [
  { label: "System", style: { inlineSize: "18%", background: "var(--chart-system)" } },
  { label: "Tools", style: { inlineSize: "26%", background: "var(--chart-tools)" } },
  { label: "Conversation", style: { inlineSize: "30%", background: "var(--chart-conversation)" } },
] as const
const usage = ref(68)
</script>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  max-inline-size: 360px;
}

.meter {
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
  display: flex;
  overflow: hidden;
  block-size: 8px;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--bg-emphasis);
}

.fill {
  block-size: 100%;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--accent-solid);
  transition: inline-size var(--duration-fast) var(--ease-out);
}

.segment {
  block-size: 100%;
}

.actions,
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-xs);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.swatch {
  inline-size: var(--space-xs);
  block-size: var(--space-xs);
  border-radius: var(--radius-pill);
  corner-shape: round;
}
</style>
