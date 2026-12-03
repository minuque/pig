<template>
  <div v-if="!row.steps.length" class="tool-run tool-run-status">
    <div class="tool-run-head" data-testid="turn-status">
      <span class="tool-run-summary is-static" :class="{ 'is-live': Boolean(status) }">
        <RollText :text="labelText" :live="labelLive" />
        <template v-if="status?.count">
          <NumberPop :value="status.count.value" />
          {{ status.count.noun }}
        </template>
        <span v-if="duration" class="tool-run-time">{{ duration }}</span>
        <span v-if="status?.tokens" class="tool-run-time">
          ·
          <FlowNumber :value="status.tokens" :format="tokensLabel" />
        </span>
      </span>
    </div>

    <span class="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {{ announcement }}
    </span>
  </div>

  <Collapsible v-else :open="open" @update:open="emit('toggleExpand', $event)">
    <template #render="{ props: part }">
      <div v-bind="part" class="tool-run">
        <div class="tool-run-head" :data-testid="status ? 'turn-status' : undefined">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button
                v-bind="part"
                type="button"
                class="tool-run-summary"
                :class="{ 'is-live': Boolean(status) }"
              >
                <RollText v-if="status" :text="labelText" :live="labelLive" />
                <span v-else class="tool-run-label">{{ settledLabel }}</span>
                <template v-if="status?.count">
                  <NumberPop :value="status.count.value" />
                  {{ status.count.noun }}
                </template>
                <span v-if="duration && !soleThought" class="tool-run-time">{{ duration }}</span>
                <span v-if="status?.tokens" class="tool-run-time">
                  ·
                  <FlowNumber :value="status.tokens" :format="tokensLabel" />
                </span>

                <span
                  v-if="!status && (summary.lineChange.added || summary.lineChange.removed)"
                  class="tool-run-counts"
                >
                  <span v-if="summary.lineChange.added" class="added">
                    +{{ summary.lineChange.added }}
                  </span>

                  <span v-if="summary.lineChange.removed" class="removed">
                    -{{ summary.lineChange.removed }}
                  </span>
                </span>
              </button>
            </template>
          </CollapsibleTrigger>

          <ChevronRightIcon
            class="tool-run-caret"
            :class="{ 'is-open': open }"
            data-icon="inline"
          />

          <ToolThumbs v-if="images.length" class="tool-run-thumbs" :images="images" />
        </div>

        <span v-if="status" class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {{ announcement }}
        </span>

        <CollapsibleContent class="tool-run-body">
          <div v-if="soleThought" class="thought-body">
            <ToolOutput :text="soleThought.text" soft-wrap />
          </div>

          <ToolRunCard
            v-else
            :row="row"
            :expanded-tools="expandedTools"
            @toggle-tool="(id, value) => emit('toggleTool', id, value)"
          />
        </CollapsibleContent>
      </div>
    </template>
  </Collapsible>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "@i18n/index.js"
import { ChevronRightIcon } from "@components/icons/index.js"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { FlowNumber } from "@pig/ui/flow-number"
import { NumberPop } from "@pig/ui/number-pop"
import { RollText } from "@pig/ui/roll-text"
import ToolOutput from "@features/transcript-view/components/ToolOutput.vue"
import ToolRunCard from "@features/transcript-view/components/tool/ToolRunCard.vue"
import ToolThumbs from "@features/transcript-view/components/tool/ToolThumbs.vue"
import { injectTurnStatus } from "@features/transcript-view/hooks/use-turn-status.js"
import { toolRunImages, toolRunSummary } from "@features/transcript-view/lib/tool-run.js"
import { formatOutputTokens } from "@features/transcript-view/lib/transcript-activity.js"
import { thoughtStepLabel } from "@features/transcript-view/lib/transcript-row-label.js"
import type { ToolRow as ToolRowModel } from "@features/transcript-view/type.js"
import { formatElapsed } from "@utils/time.js"

const props = defineProps<{
  row: ToolRowModel
  expanded: boolean | undefined
  expandedTools: Map<string, boolean>
}>()
const emit = defineEmits<{
  toggleExpand: [open: boolean]
  toggleTool: [id: string, open: boolean]
}>()
const { t } = useI18n()
const status = injectTurnStatus(() => props.row.id)
const duration = computed(() => {
  if (status.value) return status.value.elapsed
  const { startedAt, endedAt } = props.row

  if (startedAt === undefined || endedAt === undefined) return ""
  return formatElapsed(endedAt - startedAt)
})
const images = computed(() => toolRunImages(props.row))
const open = computed(() => props.expanded ?? false)
const summary = computed(() => toolRunSummary(props.row))
const soleThought = computed(() => {
  const [step, ...rest] = props.row.steps
  return !status.value && !rest.length && step?.type === "thought" ? step : undefined
})
const settledLabel = computed(() => {
  if (soleThought.value) return thoughtStepLabel(soleThought.value)
  const parts = summary.value.parts.map((part) =>
    part.kind === "text" ? part.text : `${part.prefix} ${part.count} ${part.suffix}`,
  )
  const label = parts.join(", ")
  const failed = summary.value.failCount
  return failed ? `${label}${t("transcript.failedCount", { count: failed })}` : label
})
const labelText = computed(() => status.value?.label ?? settledLabel.value)
const labelLive = computed(() => status.value?.live ?? false)
const announcement = computed(() => {
  const current = status.value

  if (!current) return ""
  return current.count
    ? `${current.label} ${current.count.value} ${current.count.noun}`
    : current.label
})

function tokensLabel(tokens: number) {
  return t("transcript.tokensCount", { count: formatOutputTokens(tokens) })
}
</script>

<style scoped>
.tool-run {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tool-run-body {
  min-width: 0;
}

.thought-body {
  min-width: 0;
  padding-block-start: var(--space-sm);
  font-size: var(--text-meta);
  line-height: var(--text-code-line);
}

.tool-run-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  max-width: 100%;
  min-width: 0;
  color: var(--fg-secondary);
}

.tool-run-summary {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  text-align: start;
  cursor: pointer;
}

.tool-run-summary.is-static {
  cursor: default;
}

.tool-run-label {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.tool-run-summary:not(.is-static)::after {
  content: "";
  position: absolute;
  inset: 0;
}

.tool-run-summary:is(:focus-visible, [aria-expanded="true"]),
.tool-run-head:has(.tool-run-summary:is(:focus-visible, [aria-expanded="true"])) .tool-run-caret {
  color: var(--fg);
}

@media (hover: hover) {
  .tool-run-summary:not(.is-static):hover,
  .tool-run-head:has(.tool-run-summary:hover) .tool-run-caret {
    color: var(--fg);
  }
}

.tool-run-thumbs {
  margin-inline-start: auto;
  padding-inline-start: var(--space-xs);
}

.tool-run-counts {
  display: flex;
  flex: none;
  gap: var(--space-2xs);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.tool-run-time {
  flex: none;
  color: var(--fg-secondary);
  font-variant-numeric: tabular-nums;
}

.tool-run-summary.is-live .tool-run-time {
  min-inline-size: 4ch;
  text-align: end;
}

.added {
  padding: 0 var(--space-2xs);
  border-radius: var(--radius-min);
  background: var(--success-subtle);
  color: var(--success-text);
}

.removed {
  padding: 0 var(--space-2xs);
  border-radius: var(--radius-min);
  background: var(--danger-subtle);
  color: var(--danger-text);
}

.tool-run-caret {
  flex: none;
  width: var(--icon-sm);
  height: var(--icon-sm);
  transition: transform var(--duration-fast) var(--ease-out);
}

.tool-run-caret.is-open {
  transform: rotate(90deg);
}

@media (prefers-reduced-motion: reduce) {
  .tool-run-caret {
    transition: none;
  }
}
</style>
