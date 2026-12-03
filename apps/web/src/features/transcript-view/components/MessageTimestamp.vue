<template>
  <div
    v-if="valid"
    class="stamp"
    :data-pinned="pinned || undefined"
    :data-copy-before="copyBefore || undefined"
    role="group"
    :aria-label="t('transcript.messageActions')"
  >
    <CopyButton v-if="text" :text="text" />

    <TooltipTrigger v-if="sharedTooltip" :controller="sharedTooltip" :payload="full">
      <template #render="{ props: part }">
        <time v-bind="part" class="stamp-time" :datetime="iso">{{ relative }}</time>
      </template>
    </TooltipTrigger>

    <Tooltip v-else>
      <TooltipTrigger>
        <template #render="{ props: part }">
          <time v-bind="part" class="stamp-time" :datetime="iso">{{ relative }}</time>
        </template>
      </TooltipTrigger>

      <TooltipContent side="top">{{ full }}</TooltipContent>
    </Tooltip>
  </div>
</template>

<script lang="ts">
import { shallowRef, type InjectionKey } from "vue"
import type { TooltipController } from "@pig/ui/tooltip"

export const timestampTooltipKey: InjectionKey<TooltipController<string>> =
  Symbol("timestamp-tooltip")

const sharedNow = shallowRef(Date.now())
const formatters = new Map<string, Intl.DateTimeFormat>()
let subscribers = 0
let intervalId: ReturnType<typeof setInterval> | undefined

function retainNow() {
  subscribers += 1

  if (subscribers === 1) {
    sharedNow.value = Date.now()
    intervalId = setInterval(() => {
      sharedNow.value = Date.now()
    }, 60_000)
  }

  return () => {
    subscribers -= 1

    if (subscribers === 0 && intervalId !== undefined) {
      clearInterval(intervalId)
      intervalId = undefined
    }
  }
}

function dateFormatter(locale: string): Intl.DateTimeFormat {
  let formatter = formatters.get(locale)

  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    formatters.set(locale, formatter)
  }

  return formatter
}
</script>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount } from "vue"
import { useI18n } from "@i18n/index.js"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"
import { formatRelative } from "@utils/time.js"

const props = withDefaults(
  defineProps<{
    timestamp: number
    text?: string
    copyBefore?: boolean
    pinned?: boolean
  }>(),
  { text: "", copyBefore: false, pinned: false },
)
const { t, locale } = useI18n()
const sharedTooltip = inject(timestampTooltipKey, undefined)
const releaseNow = retainNow()
onBeforeUnmount(releaseNow)
const valid = computed(() => Number.isFinite(props.timestamp) && props.timestamp > 0)
const date = computed(() => new Date(props.timestamp))
const iso = computed(() => (valid.value ? date.value.toISOString() : ""))
const relative = computed(() =>
  valid.value ? formatRelative(props.timestamp, sharedNow.value, locale.value) : "",
)
const full = computed(() => (valid.value ? dateFormatter(locale.value).format(date.value) : ""))
</script>

<style scoped>
.stamp {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  width: fit-content;
  min-height: var(--control-sm);
  color: var(--fg-muted);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

.stamp[data-copy-before] {
  flex-direction: row-reverse;
}

.stamp-time {
  padding-inline: var(--space-2xs);
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.stamp :deep(.copy-button) {
  position: static;
}
</style>
