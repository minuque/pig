<template>
  <Card v-for="(image, i) in shown" :key="i" size="s" variant="surface" class="thumb">
    <template #render="{ props: part }">
      <button v-bind="part" type="button" @click="show(i)">
        <img
          :src="image.src"
          :alt="image.title"
          class="thumb-img"
          loading="lazy"
          decoding="async"
        />
      </button>
    </template>
  </Card>

  <ImageViewer v-model:open="open" v-model:index="index" :images="shown" />
</template>

<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "@i18n/index.js"
import { Card } from "@pig/ui/card"
import ImageViewer from "@features/preview/components/ImageViewer.vue"
import { transcriptImageSrc } from "@features/transcript-view/lib/transcript-format.js"
import type { TranscriptImage } from "@features/transcript-view/type.js"

const { t } = useI18n()
const props = withDefaults(defineProps<{ images: readonly TranscriptImage[]; alt?: string }>(), {
  alt: "",
})
const open = ref(false)
const index = ref(0)
const shown = computed(() =>
  props.images.map((image) => ({
    src: transcriptImageSrc(image.data, image.mimeType),
    title: props.alt || t("transcript.image"),
  })),
)

function show(i: number) {
  index.value = i
  open.value = true
}
</script>

<style scoped>
.thumb[data-slot="card"] {
  --card-padding: 0;
  --card-background-color: var(--bg);

  width: 30%;
  border: 0;
  cursor: zoom-in;
}

.thumb-img {
  display: block;
  width: 100%;
  height: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}
</style>
