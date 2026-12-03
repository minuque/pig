<template>
  <span class="sr-only" role="status" aria-live="polite" aria-atomic="true">
    {{ label ? (detail ? `${label} · ${detail}` : label) : "" }}
  </span>

  <div v-if="label" class="turn-status" :data-tone="retry ? 'warning' : undefined">
    <RotateCcwIcon v-if="retry" class="turn-status-icon size-icon-sm" aria-hidden="true" />

    <Minimize2Icon
      v-else-if="compacting"
      class="turn-status-icon size-icon-sm"
      aria-hidden="true"
    />

    <StatusIndicator v-else appearance="icon" status="running" size="s" />

    <span class="turn-status-label">
      <RollText :text="label" :live="!retry" />

      <OverflowTooltip v-if="detail" class="turn-status-detail" :content="detail">
        · {{ detail }}
      </OverflowTooltip>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue"
import { useIntervalFn } from "@vueuse/core"
import { useI18n } from "@i18n/index.js"
import { Minimize2Icon, RotateCcwIcon } from "@components/icons/index.js"
import { RollText } from "@pig/ui/roll-text"
import { StatusIndicator } from "@pig/ui/status-indicator"
import { OverflowTooltip } from "@pig/ui/tooltip"
import type { SessionActivity, SessionPhase } from "@/types/common-type.js"
import { errorSummary } from "@features/transcript-view/lib/error-summary.js"
import { formatElapsed } from "@utils/time.js"

const props = defineProps<{
  phase: SessionPhase | undefined
  activity?: SessionActivity | undefined
}>()
const { t } = useI18n()
const retry = computed(() => (props.activity?.kind === "retry" ? props.activity : undefined))
const compacting = computed(
  () => props.activity?.kind === "compaction" || props.phase === "compaction",
)
const now = shallowRef(Date.now())
const tick = useIntervalFn(
  () => {
    now.value = Date.now()
  },
  1000,
  { immediate: false },
)

watch(
  retry,
  (value) => {
    now.value = Date.now()

    if (value) tick.resume()
    else tick.pause()
  },
  { immediate: true },
)

const detail = computed(() => {
  if (retry.value) return errorSummary(retry.value.errorMessage)

  if (props.activity?.kind === "compaction")
    return t(`transcript.compactionReason.${props.activity.reason}`)
  return ""
})
const label = computed(() => {
  if (retry.value) {
    const remainingMs = Math.ceil((retry.value.retryAt - now.value) / 1000) * 1000
    const values = {
      attempt: retry.value.attempt,
      max: retry.value.maxAttempts,
      duration: formatElapsed(remainingMs, { showMs: false }),
    }
    return remainingMs > 0
      ? t("transcript.retryCountdown", values)
      : t("transcript.retryAttemptLive", values)
  }

  if (compacting.value) return t("transcript.compressing")

  if (props.phase === "retry") return t("transcript.retrying")

  if (props.phase === "branch_summary") return t("transcript.branchSummary")
  return ""
})
</script>

<style scoped>
.turn-status {
  display: flex;
  position: relative;
  align-items: center;
  gap: var(--space-xs);
  box-sizing: border-box;
  width: 100%;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  margin-block-end: calc(-1 * var(--radius-dialog));
  padding: var(--space-xs) var(--space-sm) calc(var(--space-xs) + var(--radius-dialog));
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-dialog) var(--radius-dialog) 0 0;
  background-color: var(--bg-surface);
  background-clip: padding-box;
  animation: rise-in var(--duration-normal) var(--ease-out);
}

.turn-status[data-tone] {
  border-color: var(--tone-border);
  background-image: linear-gradient(var(--tone-subtle), var(--tone-subtle));
}

.turn-status-icon {
  flex: none;
  color: var(--fg-muted);
}

.turn-status[data-tone] .turn-status-icon {
  color: var(--tone-text);
}

.turn-status-label {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
  color: var(--fg);
  font-variant-numeric: tabular-nums;
}

.turn-status-detail {
  min-width: 0;
  overflow: hidden;
  color: var(--fg-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .turn-status {
    animation: none;
  }
}
</style>
