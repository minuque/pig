<template>
  <div class="model-row" :data-current="current ? '' : undefined">
    <button
      type="button"
      class="model-item"
      data-menu-item
      :data-disabled="disabled ? '' : undefined"
      :disabled="disabled"
      @click="emit('select')"
    >
      <VendorMark :vendor="vendorId" :name="vendorName" :size="16" />
      <span class="model-name">{{ vendorId }}/{{ modelName }}</span>
    </button>

    <IconButton
      type="button"
      size="s"
      variant="ghost"
      color="neutral"
      class="fav"
      :aria-label="
        favorite
          ? t('composer.unfavorite', { name: modelName })
          : t('composer.favorite', { name: modelName })
      "
      :aria-pressed="favorite"
      :class="{ on: favorite }"
      @click="emit('toggleFavorite')"
    >
      <StarFilledIcon v-if="favorite" />
      <StarIcon v-else />
    </IconButton>
  </div>
</template>

<script setup lang="ts">
import { IconButton } from "@pig/ui/button"
import { useI18n } from "@i18n/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import { StarFilledIcon, StarIcon } from "@components/icons/index.js"

withDefaults(
  defineProps<{
    vendorId: string
    vendorName: string
    modelName: string
    current: boolean
    favorite: boolean
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  select: []
  toggleFavorite: []
}>()
const { t } = useI18n()
</script>

<style scoped>
.model-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--control-xs);
  align-items: center;
  height: var(--control-md);
  padding-inline-end: var(--space-2xs);
  border-radius: var(--radius-control);
  transition: background-color var(--duration-fast) var(--ease-out);
}

.model-row:hover,
.model-row:focus-within {
  background: var(--bg-hover);
}

.model-row[data-current] {
  background: var(--bg-selected);
}

.model-item {
  flex: 1 1 auto;
  min-inline-size: 0;
  gap: var(--space-xs);
  block-size: var(--control-md);
  padding-inline: var(--space-xs);
  padding-block: 0;
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--fg);
  font-family: inherit;
  font-size: var(--text-ui);
  line-height: var(--text-ui--line-height);
  text-align: start;
  cursor: pointer;
}

.model-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fav.on,
.fav.on:hover {
  color: var(--favorite);
}
</style>
