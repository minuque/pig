<template>
  <span class="state-slot">
    <span class="state-mark">
      <span v-if="working" class="working-status">
        <CircleDashedIcon class="size-icon-lg working-icon" />
        <span>{{ t("session.sectionWorking") }}</span>
        <span class="working-elapsed">{{ elapsed }}</span>
      </span>

      <SessionStateIcon v-else-if="glyphState" :state="glyphState" />
      <span v-else class="time-label">{{ timeLabel }}</span>
    </span>

    <span v-if="!placeholder && (!working || draft)" class="row-actions">
      <button
        v-if="draft && !placeholder"
        class="row-action row-discard press-scale"
        type="button"
        :aria-label="t('session.discardDraft')"
        @click.prevent.stop="emit('discardDraft')"
      >
        <XIcon class="size-icon" />
      </button>

      <button
        v-if="!placeholder && !working"
        class="row-action press-scale"
        type="button"
        :aria-label="actionLabel"
        @click.prevent.stop="settled ? emit('unsettle') : emit('settle')"
        @pointerdown.stop="onActionPointerDown"
      >
        <Undo2Icon v-if="settled" class="size-icon" />
        <CheckIcon v-else class="size-icon" />
        <span v-if="variant === 'card'" class="row-action-label">{{ actionLabel }}</span>
      </button>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from "vue"
import { useIntervalFn } from "@vueuse/core"
import { useI18n } from "@i18n/index.js"
import SessionStateIcon from "@features/session-nav/components/SessionStateIcon.vue"
import { formatRelativeTime } from "@features/session-nav/lib/format.js"
import { formatElapsed } from "@utils/time.js"
import type {
  SidebarRowFoot,
  SidebarSession,
  SidebarSessionState,
  SidebarStateGlyph,
} from "@features/session-nav/type.js"
import { CheckIcon, CircleDashedIcon, Undo2Icon, XIcon } from "@components/icons/index.js"

function sessionGlyph(
  session: Pick<SidebarSession, "draft">,
  state: SidebarSessionState | undefined,
): SidebarStateGlyph | undefined {
  if (state === "waiting") return "waiting"

  if (state === "running") return "running"

  if (state === "unread") return "unread"

  if (session.draft) return "draft"

  if (state === "error") return "error"
  return undefined
}

const props = defineProps<{
  session: SidebarSession
  foot: SidebarRowFoot | undefined
  variant: "card" | "slim"
  settled: boolean
  startedAt: number | undefined
  placeholder: boolean
}>()
const emit = defineEmits<{
  settle: []
  unsettle: []
  discardDraft: []
  sweepStart: [event: PointerEvent]
}>()
const { t } = useI18n()
const working = computed(
  () =>
    props.variant === "card" && props.startedAt !== undefined && props.foot?.state !== "waiting",
)
const draft = computed(() => Boolean(props.session.draft || props.foot?.draft))
const glyphState = computed(() => sessionGlyph({ draft: draft.value }, props.foot?.state))
const timeLabel = computed(() => formatRelativeTime(props.session.updatedAt))
const actionLabel = computed(() => (props.settled ? t("session.unsettle") : t("session.settle")))
const tick = shallowRef(Date.now())
const elapsed = computed(() =>
  props.startedAt === undefined
    ? ""
    : formatElapsed(tick.value - props.startedAt, { showMs: false }),
)
const clock = useIntervalFn(
  () => {
    tick.value = Date.now()
  },
  1_000,
  { immediate: false },
)

watch(
  working,
  (value) => {
    if (!value) {
      clock.pause()
      return
    }

    tick.value = Date.now()
    clock.resume()
  },
  { immediate: true },
)

function onActionPointerDown(event: PointerEvent) {
  if (event.button === 0 && !props.placeholder) emit("sweepStart", event)
}
</script>

<style scoped>
.state-slot {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  min-width: var(--control-2xs);
  height: var(--control-2xs);
  margin-inline-start: auto;
}

.state-mark {
  display: grid;
  place-items: center;
  transition: opacity var(--duration-fast) var(--ease-out);
}

.time-label {
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  line-height: var(--text-meta--line-height);
  white-space: nowrap;
}

.working-status {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--info-text);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-meta--line-height);
  white-space: nowrap;
}

.working-icon {
  flex: none;
}

.working-elapsed {
  font-variant-numeric: tabular-nums;
}

.session-item:is(:hover, :focus-within, .is-menu-open, .is-swept)
  .state-slot:has(.row-action)
  .state-mark {
  visibility: hidden;
  opacity: 0;
}

.row-actions {
  position: absolute;
  inset-inline-end: calc(var(--space-xs) * -1);
  top: 50%;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: var(--card-surface);
  translate: 0 -50%;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity var(--duration-fast) var(--ease-out),
    visibility 0s var(--duration-fast);
}

.row-actions::before {
  content: "";
  position: absolute;
  inset-block: 0;
  inset-inline-end: 100%;
  inline-size: var(--space-lg);
  background: var(--card-surface);
  mask-image: linear-gradient(to left, black, transparent);
  pointer-events: none;
}

.row-action {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  padding-block: 2px;
  padding-inline: var(--space-xs);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  white-space: nowrap;
  transition: color var(--duration-fast) var(--ease-out);
}

.session-card.slim .row-actions {
  inset-inline-end: -2px;
}

.session-card.slim .row-action {
  padding-inline: 2px;
}

.session-item:is(:hover, :focus-within) .row-actions,
.row-actions:focus-within {
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  transition:
    opacity var(--duration-fast) var(--ease-out),
    visibility 0s;
}

.row-action:hover,
.row-action:focus-visible {
  color: var(--fg);
}

.session-item.is-swept .state-mark {
  visibility: hidden;
  opacity: 0;
}

.session-item.is-menu-open .row-actions,
.session-item.is-swept .row-actions {
  color: var(--fg);
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  transition:
    opacity var(--duration-fast) var(--ease-out),
    visibility 0s;
}

:global([data-drag-preview] .session-item .state-mark),
:global([data-drag-preview] .session-item .row-actions) {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}

@media (prefers-reduced-motion: reduce) {
  .state-mark,
  .row-actions,
  .row-action {
    transition: none;
  }
}
</style>
