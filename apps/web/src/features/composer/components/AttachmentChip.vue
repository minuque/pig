<template>
  <div v-if="item.url" class="tile" :data-status="status">
    <button
      type="button"
      class="tile-open"
      :aria-label="t('common.preview', { name: item.name })"
      @click="emit('preview', item)"
    >
      <img class="tile-image" :src="item.url" :alt="item.name" />
    </button>

    <span v-if="status === 'uploading'" class="tile-progress">{{ progress }}%</span>

    <Tooltip v-if="status === 'error'">
      <TooltipTrigger>
        <template #render="{ props: part }">
          <IconButton
            v-bind="part"
            type="button"
            size="s"
            radius="full"
            class="tile-action tile-retry"
            :aria-label="t('composer.attachmentRetry')"
            @click="emit('retry', item.id)"
          >
            <RotateCwIcon class="size-icon-sm" />
          </IconButton>
        </template>
      </TooltipTrigger>

      <TooltipContent>{{ failure || t("composer.attachmentRetry") }}</TooltipContent>
    </Tooltip>

    <IconButton
      type="button"
      size="s"
      radius="full"
      class="tile-action tile-remove"
      :aria-label="t('composer.removeAttachment', { name: item.name })"
      @click="emit('remove', item.id)"
    >
      <XIcon class="size-icon-sm" />
    </IconButton>
  </div>

  <div v-else class="file" :data-status="status">
    <InlineChip :label="item.name" :tip="item.name">
      <template #icon>
        <LanguageIcon :language="mentionLanguage(item.name)" class="file-icon" aria-hidden="true" />
      </template>
    </InlineChip>

    <span v-if="status === 'uploading'" class="file-meta">{{ progress }}%</span>
    <span v-else-if="status === 'error'" class="file-meta file-failure">{{ failure }}</span>
    <span v-else class="file-meta">{{ formatFileSize(item.size) }}</span>

    <IconButton
      v-if="status === 'error'"
      type="button"
      size="s"
      variant="ghost"
      color="neutral"
      class="file-action"
      :aria-label="t('composer.attachmentRetry')"
      @click="emit('retry', item.id)"
    >
      <RotateCwIcon class="size-icon-sm" />
    </IconButton>

    <IconButton
      type="button"
      size="s"
      variant="ghost"
      color="neutral"
      class="file-action file-remove"
      :aria-label="t('composer.removeAttachment', { name: item.name })"
      @click="emit('remove', item.id)"
    >
      <XIcon class="size-icon-sm" />
    </IconButton>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { RotateCwIcon, XIcon } from "@components/icons/index.js"
import LanguageIcon from "@components/icons/LanguageIcon.vue"
import InlineChip from "@features/composer/components/InlineChip.vue"
import type { ComposerAttachment } from "@/types/attachment-type.js"
import { formatFileSize } from "@features/composer/lib/attachment-size.js"
import type { AttachmentStatus } from "@features/composer/lib/attachment-upload.js"
import { mentionLanguage } from "@features/composer/lib/editor/reply-citation.js"

withDefaults(
  defineProps<{
    item: ComposerAttachment
    status?: AttachmentStatus
    progress?: number
    failure?: string
  }>(),
  { status: "idle", progress: 0, failure: "" },
)

const emit = defineEmits<{
  remove: [id: string]
  preview: [item: ComposerAttachment]
  retry: [id: string]
}>()
const { t } = useI18n()
</script>

<style scoped>
.tile {
  position: relative;
  flex: none;
  inline-size: 64px;
  block-size: 64px;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-control);
  background: var(--bg);
}

.tile-open {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: zoom-in;
}

.tile-image {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}

.tile-progress {
  position: absolute;
  inset-block-end: 0;
  inset-inline: 0;
  padding-inline: var(--space-2xs);
  background: var(--media-scrim);
  color: var(--white);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  text-align: center;
  pointer-events: none;
}

.tile-action[data-icon-button] {
  position: absolute;
  inset-block-start: var(--space-2xs);
  background: var(--media-control);
  color: var(--white);
}

.tile-action[data-icon-button]:hover {
  background: var(--media-control-hover);
}

.tile-remove[data-icon-button] {
  inset-inline-end: var(--space-2xs);
}

.tile-retry[data-icon-button] {
  inset-block: auto var(--space-2xs);
  inset-inline-start: var(--space-2xs);
}

.file {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  min-inline-size: 0;
  max-inline-size: 100%;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
}

.file-icon {
  flex: none;
  inline-size: var(--icon-sm);
  block-size: var(--icon-sm);
}

.file-meta {
  flex: none;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.file-failure {
  flex: 0 1 auto;
  max-inline-size: 16em;
  overflow: hidden;
  color: var(--danger-text);
  text-overflow: ellipsis;
}

.file-action[data-icon-button] {
  flex: none;
  inline-size: var(--control-2xs);
  height: var(--control-2xs);
}

.file-remove {
  opacity: 0;
  transition: opacity var(--duration-fast) var(--ease-out);
}

.file:is(:hover, :focus-within) .file-remove {
  opacity: 1;
}

@media (pointer: coarse) {
  .file-remove {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .file-remove {
    transition: none;
  }
}
</style>
