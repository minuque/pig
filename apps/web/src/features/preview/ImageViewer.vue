<template>
  <Dialog v-model:open="open">
    <DialogContent class="image-viewer" bleed :show-close-button="false">
      <DialogTitle class="sr-only">{{ current?.title }}</DialogTitle>

      <Carousel v-model:page="page" class="viewer" :aria-label="t('transcript.image')">
        <CarouselViewport class="viewer-viewport">
          <CarouselContent class="viewer-track">
            <CarouselItem
              v-for="(image, i) in images"
              :key="i"
              class="viewer-slide"
              @pointerdown="pressAt = [$event.clientX, $event.clientY]"
              @click="closeOnTap"
            >
              <img
                :src="image.src"
                :alt="image.title"
                class="viewer-image"
                draggable="false"
                @load="measure(i, $event)"
              />
            </CarouselItem>
          </CarouselContent>
        </CarouselViewport>

        <template v-if="images.length > 1">
          <CarouselPrevious>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                size="m"
                variant="ghost"
                color="neutral"
                radius="full"
                class="viewer-step is-prev"
                :aria-label="t('common.previous')"
              >
                <ChevronLeftIcon class="size-icon-lg" />
              </IconButton>
            </template>
          </CarouselPrevious>

          <CarouselNext>
            <template #render="{ props: part }">
              <IconButton
                v-bind="part"
                size="m"
                variant="ghost"
                color="neutral"
                radius="full"
                class="viewer-step is-next"
                :aria-label="t('common.next')"
              >
                <ChevronRightIcon class="size-icon-lg" />
              </IconButton>
            </template>
          </CarouselNext>
        </template>
      </Carousel>

      <p class="viewer-caption" aria-live="polite">
        <span class="viewer-name">{{ current?.title }}</span>
        <span v-if="sizes[index]">{{ sizes[index] }}</span>
        <span v-if="images.length > 1">{{ index + 1 }} / {{ images.length }}</span>
      </p>

      <DialogClose>
        <template #render="{ props: part }">
          <IconButton
            v-bind="part"
            size="m"
            variant="ghost"
            color="neutral"
            radius="full"
            class="viewer-close"
            :aria-label="t('common.close')"
          >
            <XIcon class="size-icon-lg" />
          </IconButton>
        </template>
      </DialogClose>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from "vue"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  CarouselViewport,
} from "@ui-sdk/vue/carousel"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@pig/ui/dialog"
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from "@components/icons/index.js"

export type PreviewImage = { src: string; title: string }

const TAP_SLOP = 4
const props = defineProps<{ images: readonly PreviewImage[] }>()
const open = defineModel<boolean>("open", { default: false })
const index = defineModel<number>("index", { default: 0 })
const { t } = useI18n()
const sizes = reactive<Record<number, string>>({})
const current = computed(() => props.images[index.value])
const page = computed({
  get: () => index.value + 1,
  set: (value: number) => (index.value = value - 1),
})
let pressAt: [number, number] | undefined

watch(
  () => props.images,
  () => {
    for (const key of Object.keys(sizes)) delete sizes[Number(key)]
  },
)

function measure(i: number, event: Event) {
  const img = event.target as HTMLImageElement
  sizes[i] = `${img.naturalWidth} × ${img.naturalHeight}`
}

function closeOnTap(event: MouseEvent) {
  if (event.target !== event.currentTarget || !pressAt) return
  const moved = Math.hypot(event.clientX - pressAt[0], event.clientY - pressAt[1])

  if (moved < TAP_SLOP) open.value = false
}
</script>

<style scoped>
.viewer {
  position: relative;
  flex: 1;
  min-block-size: 0;
}

.viewer-viewport {
  block-size: 100%;
  scrollbar-width: none;
}

.viewer-viewport:focus-visible {
  outline: none;
}

.viewer-track {
  display: flex;
  block-size: 100%;
}

.viewer-slide {
  display: grid;
  flex-basis: 100%;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  min-inline-size: 0;
  padding: calc(var(--space-2xl) + var(--space-md)) calc(var(--control-md) + var(--space-2xl))
    var(--space-md);
}

.viewer-image {
  display: block;
  max-inline-size: 100%;
  max-block-size: 100%;
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-dialog);
  object-fit: contain;
  user-select: none;
}

.viewer-step,
.viewer-close {
  background-color: var(--media-control);
  color: var(--white);
}

.viewer-step:hover,
.viewer-close:hover {
  background-color: var(--media-control-hover);
  color: var(--white);
}

.viewer-step {
  position: absolute;
  inset-block-start: 50%;
  translate: 0 -50%;
}

.viewer-step.is-prev {
  inset-inline-start: var(--space-lg);
}

.viewer-step.is-next {
  inset-inline-end: var(--space-lg);
}

.viewer-step:is(:disabled, [data-disabled]) {
  visibility: hidden;
}

.viewer-close {
  position: absolute;
  inset-block-start: var(--space-md);
  inset-inline-end: var(--space-lg);
}

.viewer-caption {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-inline-size: 0;
  min-block-size: calc(var(--text-meta) * var(--text-meta--line-height) + var(--space-lg));
  margin: 0;
  padding: 0 var(--space-lg) var(--space-lg);
  color: var(--media-fg);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  font-variant-numeric: tabular-nums;
}

.viewer-caption > span {
  flex: none;
  white-space: nowrap;
}

.viewer-caption > span + span::before {
  margin-inline-end: var(--space-xs);
  content: "·";
}

.viewer-caption > .viewer-name {
  flex: 0 1 auto;
  min-inline-size: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<style>
.image-viewer[data-slot="dialog-content"] {
  display: flex;
  flex-direction: column;
  inset: 0;
  inline-size: auto;
  max-inline-size: none;
  block-size: auto;
  max-block-size: none;
  overflow: hidden;
  border-radius: 0;
  background-color: var(--media-scrim);
  box-shadow: none;
}
</style>
