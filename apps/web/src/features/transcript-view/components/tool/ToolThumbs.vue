<template>
  <span v-if="images.length" class="tool-thumbs">
    <button
      v-if="rest"
      type="button"
      class="tool-thumb-more"
      :aria-label="t('common.preview', { name: images[MAX]!.title })"
      @click.stop="show(MAX)"
    >
      +{{ rest }}
    </button>

    <HoverCard v-for="(image, i) in shown" :key="i" :delay="150" :close-delay="0">
      <HoverCardTrigger>
        <template #render="{ props: part }">
          <button
            v-bind="part"
            type="button"
            class="tool-thumb"
            :aria-label="t('common.preview', { name: image.title })"
            @click.stop="show(i)"
          >
            <Card size="s" variant="surface" class="tool-thumb-card">
              <template #render="{ props: card }">
                <span v-bind="card">
                  <img :src="image.src" alt="" loading="lazy" decoding="async" />
                </span>
              </template>
            </Card>
          </button>
        </template>
      </HoverCardTrigger>

      <HoverCardContent class="tool-thumb-tip" side="top" align="center" max-width="none">
        <img :src="image.src" alt="" loading="lazy" decoding="async" />
      </HoverCardContent>
    </HoverCard>

    <ImageViewer v-model:open="open" v-model:index="index" :images="images" />
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "@i18n/index.js"
import { Card } from "@pig/ui/card"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@pig/ui/hover-card"
import ImageViewer, { type PreviewImage } from "@features/preview/components/ImageViewer.vue"

const MAX = 3
const props = defineProps<{ images: readonly PreviewImage[] }>()
const shown = computed(() => props.images.slice(0, MAX))
const rest = computed(() => Math.max(0, props.images.length - MAX))
const { t } = useI18n()
const open = ref(false)
const index = ref(0)

function show(i: number) {
  index.value = i
  open.value = true
}
</script>

<style scoped>
.tool-thumbs {
  position: relative;
  z-index: var(--z-raise);
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
}

.tool-thumb-more {
  flex: none;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
  cursor: zoom-in;
  pointer-events: auto;
}

.tool-thumb-more:hover {
  color: var(--fg);
}

.tool-thumb {
  display: block;
  flex: none;
  height: calc(var(--text-meta) * var(--text-meta--line-height));
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 0;
  border-radius: var(--radius-min);
  background: transparent;
  cursor: zoom-in;
  pointer-events: auto;
}

.tool-thumb-card[data-slot="card"] {
  --card-padding: 0;
  --card-border-radius: var(--radius-min);
  --card-background-color: var(--bg);

  width: 100%;
  height: 100%;
}

.tool-thumb-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>

<style>
.tool-thumb-tip[data-slot="hover-card-content"] {
  display: grid;
  place-items: center;
  min-inline-size: 160px;
  min-block-size: 120px;
  padding: 0;
  overflow: hidden;
}

.tool-thumb-tip img {
  display: block;
  max-inline-size: 280px;
  max-block-size: 280px;
  aspect-ratio: 4 / 3;
  object-fit: contain;
}
</style>
