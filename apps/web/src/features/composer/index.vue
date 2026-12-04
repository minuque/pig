<template>
  <form
    class="prompt"
    :data-mention-over="mentionDrop.over.value || undefined"
    @submit.prevent="submitIntent"
    @dragenter.capture="mentionDrop.onDrag"
    @dragover.capture="mentionDrop.onDrag"
    @dragleave="mentionDrop.onLeave"
    @drop.capture="mentionDrop.onDrop"
  >
    <PromptEditor
      ref="editor"
      v-model:prompt="prompt"
      :placeholder="placeholder ?? answer?.placeholder"
      :running="running"
      :disabled="disabled || (answer?.locked ?? false)"
      :cwd="cwd"
      :session-id="sessionId"
      :reload-revision="reloadRevision"
      :mention-sessions="mentionSessions"
      :editing-queue="editingQueue"
      @submit="submitIntent"
      @paste-files="attachments.addFiles"
      @remove-attachments="removeInlineFiles"
      @open-file="emit('openFile', $event)"
      @jump-reply="emit('jumpReply', $event)"
      @cancel-queue-edit="emit('cancelQueueEdit')"
      @history-prev="emit('historyPrev')"
      @history-next="emit('historyNext')"
    >
      <template v-if="$slots.plate" #plate>
        <slot name="plate" />
      </template>

      <template #attachments>
        <AttachmentTray
          :files="trayFiles"
          :error="attachmentError"
          :status="attachmentStatus"
          :progress="attachmentProgress"
          :errors="attachmentErrors"
          @remove="removeAttachment"
          @retry="attachments.retryItem"
          @preview="onPreview"
          @dismiss-error="attachments.dismissError"
        />
      </template>

      <template #left>
        <IconButton
          type="button"
          size="m"
          variant="ghost"
          color="neutral"
          :aria-label="t('composer.addAttachment')"
          :disabled="attachmentsFull || disabled"
          @mousedown.prevent
          @click="pickFiles"
        >
          <PaperclipIcon class="size-icon" />
        </IconButton>

        <input ref="fileInput" type="file" multiple hidden @change="onFilesPicked" />
      </template>

      <template #tools>
        <ModelPicker
          v-model:open="modelPickerOpen"
          v-model:model="model"
          v-model:level="level"
          :catalog="catalog"
          :locked="switchLocked || disabled"
        />
      </template>

      <template #right>
        <ComposerPrimaryAction
          :running="running"
          :steer-held="steerHeld"
          :editing-queue="editingQueue"
          :stop-phase="stopPhase"
          :send-disabled="sendDisabled"
          :has-payload="hasPayload"
          :has-attachments="hasAttachments"
          :answer="answer"
          @submit="submitIntent"
          @abort="emit('abort')"
        />
      </template>
    </PromptEditor>

    <ImageViewer v-model:open="previewOpen" v-model:index="previewIndex" :images="previewImages" />
  </form>
</template>

<script setup lang="ts">
import { computed, provide, ref, useTemplateRef, watch } from "vue"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import AttachmentTray from "@features/composer/components/AttachmentTray.vue"
import ComposerPrimaryAction from "@features/composer/components/ComposerPrimaryAction.vue"
import ModelPicker from "@features/composer/components/ModelPicker.vue"
import PromptEditor from "@features/composer/components/PromptEditor.vue"
import ImageViewer from "@features/preview/components/ImageViewer.vue"
import type { ComposerAttachment } from "@/types/attachment-type.js"
import { useComposerAbortHotkey } from "@features/composer/hooks/use-composer-abort-hotkey.js"
import { useMentionDrop } from "@features/composer/hooks/use-mention-drop.js"
import {
  MAX_COMPOSER_ATTACHMENTS,
  type ComposerAttachmentsApi,
} from "@features/composer/hooks/use-composer-attachments.js"
import type {
  ComposerModel,
  ComposerPreset,
  ComposerVendor,
  ReplyInsertRequest,
} from "@features/composer/type.js"
import { PaperclipIcon } from "@components/icons/index.js"
import { composerAttachmentKey } from "@features/composer/lib/editor/chip-actions.js"
import {
  attachmentToken,
  attachmentTokenIds,
  withoutAttachmentToken,
  withoutAttachmentTokens,
} from "@utils/prompt-segments.js"
import type { MentionSession, StopPhase } from "@/types/composer-type.js"

const { t } = useI18n()
const props = withDefaults(
  defineProps<{
    catalog: ComposerVendor[]
    attachments: ComposerAttachmentsApi
    running?: boolean
    switchLocked?: boolean
    editingQueue?: boolean
    stopPhase?: StopPhase
    sendDisabled?: boolean
    sessionId?: string | undefined
    cwd?: string | undefined
    reloadRevision?: number | undefined
    mentionSessions?: ((query: string) => readonly MentionSession[]) | undefined
    answer?:
      | { locked: boolean; placeholder?: string | undefined; label: string; ready: boolean }
      | undefined
    disabled?: boolean
    placeholder?: string | undefined
  }>(),
  {
    running: false,
    switchLocked: false,
    editingQueue: false,
    stopPhase: "idle",
    sendDisabled: false,
    sessionId: undefined,
    cwd: undefined,
    reloadRevision: undefined,
    mentionSessions: undefined,
    answer: undefined,
    disabled: false,
    placeholder: undefined,
  },
)
const prompt = defineModel<string>("prompt", { required: true })
const preset = defineModel<ComposerPreset | undefined>("preset")
const emit = defineEmits<{
  send: [text: string]
  steer: [text: string]
  queue: [text: string]
  saveEdit: []
  abort: []
  openFile: [path: string]
  jumpReply: [target: { sessionId: string; entryId: string; text?: string | undefined }]
  cancelQueueEdit: []
  historyPrev: []
  historyNext: []
}>()
const model = computed({
  get: () => preset.value?.model,
  set: (next: ComposerModel | undefined) => {
    if (next) preset.value = { model: next, thinkingLevel: preset.value?.thinkingLevel ?? "" }
  },
})
const level = computed({
  get: () => preset.value?.thinkingLevel ?? "",
  set: (thinkingLevel: string) => {
    if (preset.value) preset.value = { ...preset.value, thinkingLevel }
  },
})
const modelPickerOpen = ref(false)
const previewOpen = ref(false)
const previewIndex = ref(0)
const fileInput = useTemplateRef("fileInput")
const editor = useTemplateRef("editor")
const attachmentFiles = computed(() => props.attachments.files.value)
provide(composerAttachmentKey, (id) => attachmentFiles.value.find((file) => file.id === id))
const inlineIds = computed(() => attachmentTokenIds(prompt.value))
const trayFiles = computed(() =>
  attachmentFiles.value.filter((file) => file.url || !inlineIds.value.has(file.id)),
)
const previewFiles = computed(() => attachmentFiles.value.filter((file) => file.url))
const previewImages = computed(() =>
  previewFiles.value.map((file) => ({ src: file.url, title: file.name })),
)
const attachmentStatus = computed(() => props.attachments.status.value)
const attachmentProgress = computed(() => props.attachments.progress.value)
const attachmentErrors = computed(() => props.attachments.errors.value)
const attachmentError = computed(() => props.attachments.error.value)
const attachmentsFull = computed(() => attachmentFiles.value.length >= MAX_COMPOSER_ATTACHMENTS)
const hasAttachments = computed(() => attachmentFiles.value.length > 0)
const hasPayload = computed(() => prompt.value.trim().length > 0 || hasAttachments.value)
const steerHeld = computed(() => editor.value?.steerHeld ?? false)
const insertMarkdown = (markdown: string) => {
  if (!props.disabled) editor.value?.insertMarkdown(markdown)
}
const insertReply = (request: ReplyInsertRequest) => editor.value?.insertReply(request)
const mentionDrop = useMentionDrop(insertMarkdown)

defineExpose({ insertMarkdown, insertReply })

props.attachments.onAdded((items) => {
  if (props.disabled || props.answer) return
  const hasText = withoutAttachmentTokens(prompt.value).trim().length > 0
  const inline = items.filter((item) => !item.url || hasText)

  if (inline.length) {
    editor.value?.insertAtCaret(inline.map((item) => attachmentToken(item.id, item.name)).join(" "))
  }
})

function removeInlineFiles(ids: string[]) {
  const removed = new Set(ids)

  for (const file of attachmentFiles.value) {
    if (!file.url && removed.has(file.id)) props.attachments.remove(file.id)
  }
}

function removeAttachment(id: string) {
  props.attachments.remove(id)

  if (inlineIds.value.has(id)) prompt.value = withoutAttachmentToken(prompt.value, id)
}

watch(
  () => props.sessionId,
  () => {
    modelPickerOpen.value = false
  },
)

useComposerAbortHotkey({
  running: () => props.running,
  stopping: () => props.stopPhase === "pending",
  blocked: () =>
    previewOpen.value ||
    modelPickerOpen.value ||
    props.editingQueue ||
    Boolean(editor.value?.replyCommentOpen),
  menuOpen: () => editor.value?.menuOpen ?? false,
  abort: () => emit("abort"),
})

function submitIntent() {
  if (props.disabled) return

  if (props.answer) {
    if (props.answer.ready) emit("send", prompt.value)
    return
  }

  if (!hasPayload.value) return

  if (props.editingQueue) {
    emit("saveEdit")
    return
  }

  if (props.sendDisabled || props.stopPhase === "pending" || props.stopPhase === "landed") return

  if (props.running) {
    if (steerHeld.value) emit("steer", prompt.value)
    else emit("queue", prompt.value)
    return
  }

  emit("send", prompt.value)
}

function pickFiles() {
  fileInput.value?.click()
}

function onFilesPicked(event: Event) {
  const input = event.target as HTMLInputElement

  props.attachments.addFiles(input.files)
  input.value = ""
}

function onPreview(item: ComposerAttachment) {
  previewIndex.value = Math.max(0, previewFiles.value.indexOf(item))
  previewOpen.value = true
}

watch(previewOpen, (open, previous) => {
  if (previous && !open) editor.value?.focus()
})
</script>

<style scoped>
.prompt {
  position: relative;
  display: flex;
  flex-direction: column;
  min-block-size: 0;
  width: 100%;
  margin-inline: auto;
  padding: 0;
  background: transparent;
}

.prompt[data-mention-over] :deep(.composer-card) {
  box-shadow:
    0 0 0 var(--border-width) var(--accent-solid),
    var(--float-elevation);
}
</style>
