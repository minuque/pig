<template>
  <QueuedMessages
    v-if="queue.items.value.length"
    :items="queue.items.value"
    :editing-id="editingId"
    @reorder="queue.reorder"
    @edit="emit('edit', $event)"
    @send-now="emit('sendNow', $event)"
    @remove="emit('remove', $event)"
    @preview="showPreview"
  />

  <ImageViewer v-model:open="previewOpen" v-model:index="previewIndex" :images="previewImages" />
</template>

<script setup lang="ts">
import { ref, shallowRef } from "vue"
import { QueuedMessages } from "@features/composer/index.js"
import ImageViewer, { type PreviewImage } from "@features/preview/components/ImageViewer.vue"
import type { ComposerAttachment } from "@/types/attachment-type.js"
import type { ComposerQueueApi, QueuedPrompt } from "@features/composer/hooks/use-composer-queue.js"

const props = defineProps<{ queue: ComposerQueueApi; editingId: string | null }>()

const emit = defineEmits<{
  edit: [item: QueuedPrompt]
  sendNow: [item: QueuedPrompt]
  remove: [id: string]
}>()
const previewOpen = ref(false)
const previewIndex = ref(0)
const previewImages = shallowRef<PreviewImage[]>([])

function showPreview(image: ComposerAttachment) {
  const files = props.queue.items.value
    .find((item) => item.attachmentsPreview.includes(image))
    ?.attachmentsPreview.filter((file) => file.url) ?? [image]
  previewImages.value = files.map((file) => ({ src: file.url, title: file.name }))
  previewIndex.value = Math.max(0, files.indexOf(image))
  previewOpen.value = true
}
</script>
