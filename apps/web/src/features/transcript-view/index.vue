<template>
  <KeepAlive :max="4">
    <component
      :is="bodyComponent"
      v-if="bodyComponent && sessionId"
      :key="sessionId"
      ref="body"
      :session-id="sessionId"
      :transcript="transcript"
      :running="running"
      :phase="phase"
      :sending="sending"
      :stopping="stopping"
      :timings="timings"
      :jump-target="jumpTarget"
      :history-ready="historyReady"
      :retry-history="retryHistory"
      @jump-settled="emit('jumpSettled', $event)"
    >
      <slot />
      <template #queue><slot name="queue" /></template>
    </component>
  </KeepAlive>

  <component
    :is="bodyComponent"
    v-if="bodyComponent && !sessionId"
    ref="pendingBody"
    :session-id="sessionId"
    :transcript="transcript"
    :running="running"
    :phase="phase"
    :sending="sending"
    :stopping="stopping"
    :timings="timings"
    :jump-target="jumpTarget"
    :history-ready="historyReady"
    :retry-history="retryHistory"
    @jump-settled="emit('jumpSettled', $event)"
  >
    <slot />
    <template #queue><slot name="queue" /></template>
  </component>

  <SessionLoading v-if="!bodyComponent && showLoading" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, type Component } from "vue"
import SessionLoading from "@features/transcript-view/components/SessionLoading.vue"
import {
  getLoadedTranscriptBody,
  loadTranscriptBody,
  type ReplyJumpTarget,
} from "@features/transcript-view/index.js"
import type { SessionPhase, TranscriptItem } from "@/types/common-type.js"
import type { TurnTiming } from "@/types/common-type.js"

interface TranscriptBodyExposed {
  showScrollToLatest: boolean
  scrollToLatest: (behavior?: "auto" | "smooth") => void
}

const props = withDefaults(
  defineProps<{
    sessionId: string
    transcript: readonly TranscriptItem[]
    running: boolean
    phase?: SessionPhase | undefined
    sending?: boolean
    stopping?: boolean
    timings?: readonly TurnTiming[] | undefined
    jumpTarget?: ReplyJumpTarget | null
    historyReady?: boolean
    retryHistory?: (() => unknown) | undefined
  }>(),
  { jumpTarget: null, historyReady: true, retryHistory: undefined },
)

const emit = defineEmits<{
  jumpSettled: [seq: number]
}>()
const bodyComponent = shallowRef<Component | null>(getLoadedTranscriptBody())
const showLoading = shallowRef(false)
let loadingTimer: ReturnType<typeof setTimeout> | undefined

function loadBody() {
  loadingTimer = setTimeout(() => {
    if (!bodyComponent.value) showLoading.value = true
  }, 120)
  void loadTranscriptBody().then((component) => {
    clearTimeout(loadingTimer)
    loadingTimer = undefined
    showLoading.value = false
    bodyComponent.value = component
  })
}

if (!bodyComponent.value) loadBody()

onBeforeUnmount(() => {
  clearTimeout(loadingTimer)
})

const body = useTemplateRef<TranscriptBodyExposed | null>("body")
const pendingBody = useTemplateRef<TranscriptBodyExposed | null>("pendingBody")
const activeBody = computed(() => (props.sessionId ? body.value : pendingBody.value))
const showScrollToLatest = computed(() => activeBody.value?.showScrollToLatest ?? false)

function scrollToLatest(behavior?: "auto" | "smooth") {
  activeBody.value?.scrollToLatest(behavior)
}

defineExpose({ showScrollToLatest, scrollToLatest })
</script>
