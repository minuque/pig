<template>
  <div class="primary">
    <Tooltip :shortcut="(mode === 'stop' ? SHORTCUTS.stop : SHORTCUTS.send).keys[0]">
      <TooltipTrigger>
        <template #render="{ props: part }">
          <IconButton
            v-bind="part"
            type="button"
            size="m"
            variant="solid"
            radius="full"
            :color="mode === 'stop' ? 'danger' : 'accent'"
            class="send"
            :aria-label="label"
            :disabled="disabled"
            @mousedown.prevent
            @click="onPrimary"
          >
            <component
              :is="MODES[mode].icon"
              class="size-icon"
              :class="{
                'is-spinning': mode === 'stopping',
                'send-arrow': MODES[mode].icon === ArrowUpIcon,
              }"
              :fill="mode === 'stop' ? 'currentColor' : 'none'"
              aria-hidden="true"
            />
          </IconButton>
        </template>
      </TooltipTrigger>

      <TooltipContent>{{ label }}</TooltipContent>
    </Tooltip>

    <Tooltip v-if="mode === 'queue' || mode === 'steer'" :shortcut="SHORTCUTS.stop.keys[0]">
      <TooltipTrigger>
        <template #render="{ props: part }">
          <IconButton
            v-bind="part"
            type="button"
            size="m"
            variant="solid"
            radius="full"
            color="danger"
            class="send"
            :aria-label="t('composer.stopTurn')"
            @mousedown.prevent
            @click="emit('abort')"
          >
            <SquareIcon fill="currentColor" aria-hidden="true" />
          </IconButton>
        </template>
      </TooltipTrigger>

      <TooltipContent>{{ t("composer.stopTurn") }}</TooltipContent>
    </Tooltip>
  </div>
</template>

<script setup lang="ts">
import { SHORTCUTS } from "@utils/shortcuts.js"
import { computed, type Component } from "vue"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import type { StopPhase } from "@features/composer/type.js"
import {
  ArrowUpIcon,
  CheckIcon,
  CornerUpRightIcon,
  LoaderIcon,
  SquareIcon,
} from "@components/icons/index.js"

type PrimaryMode = "save" | "stopping" | "stop" | "steer" | "queue" | "send"

const MODES: Record<PrimaryMode, { icon: Component; key: string }> = {
  save: { icon: CheckIcon, key: "queueSaveEdit" },
  stopping: { icon: LoaderIcon, key: "stopping" },
  stop: { icon: SquareIcon, key: "stopTurn" },
  steer: { icon: CornerUpRightIcon, key: "steer" },
  queue: { icon: ArrowUpIcon, key: "queuePrompt" },
  send: { icon: ArrowUpIcon, key: "sendPrompt" },
}
const props = defineProps<{
  running: boolean
  steerHeld: boolean
  editingQueue: boolean
  stopPhase: StopPhase
  sendDisabled: boolean
  hasPayload: boolean
  hasAttachments: boolean
  answer?: { label: string; ready: boolean } | undefined
}>()
const emit = defineEmits<{ submit: []; abort: [] }>()
const { t } = useI18n()
const mode = computed<PrimaryMode>(() => {
  if (props.answer) return "send"

  if (props.editingQueue) return "save"

  if (props.stopPhase === "pending") return "stopping"

  if (!props.running) return "send"

  if (!props.hasPayload) return "stop"
  return props.steerHeld ? "steer" : "queue"
})
const steerLocked = computed(() => mode.value === "steer" && props.hasAttachments)
const label = computed(() => {
  if (props.answer) return props.answer.label
  const { key } = MODES[mode.value]
  return steerLocked.value ? t("composer.steerNoAttachments") : t(`composer.${key}`)
})
const disabled = computed(() => {
  if (props.answer) return !props.answer.ready

  if (mode.value === "save") return !props.hasPayload

  if (mode.value === "stopping" || props.stopPhase === "landed") return true

  if (mode.value === "stop") return false

  if (mode.value === "steer") return steerLocked.value || props.sendDisabled
  return props.sendDisabled || !props.hasPayload
})

function onPrimary() {
  if (disabled.value) return

  if (mode.value === "stop") emit("abort")
  else emit("submit")
}
</script>

<style scoped>
.primary {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-xs);
  min-inline-size: calc(var(--control-md) * 2 + var(--space-xs));
}

.send {
  inline-size: var(--control-md);
  height: var(--control-md);
  transition:
    transform var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);
}

.send:not(:disabled):hover {
  transform: scale(1.05);
}

.send > svg {
  inline-size: var(--icon-lg);
  block-size: var(--icon-lg);
}

.send > .send-arrow {
  inline-size: var(--icon-md);
  block-size: var(--icon-md);
  stroke-width: 3;
}

.send:disabled {
  opacity: 1;
  background: var(--bg-emphasis);
  color: var(--fg-muted);
  box-shadow: none;
}

@media (prefers-reduced-motion: reduce) {
  .send:not(:disabled):hover {
    transform: none;
  }
}
</style>
