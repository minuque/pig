<template>
  <Story title="IconButton">
    <Variant title="Variants">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <IconButton
          v-for="variant in VARIANTS"
          :key="variant"
          :variant="variant"
          :aria-label="variant"
        >
          <CopyIcon class="size-icon" />
        </IconButton>
      </div>
    </Variant>

    <Variant title="Colors">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <IconButton variant="solid" color="accent" aria-label="Accent">
          <CopyIcon class="size-icon" />
        </IconButton>
        <IconButton variant="ghost" color="neutral" aria-label="Neutral">
          <CopyIcon class="size-icon" />
        </IconButton>
        <IconButton variant="outline" color="danger" aria-label="Danger outline">
          <TrashIcon class="size-icon" />
        </IconButton>
        <IconButton variant="ghost" color="danger" aria-label="Danger ghost">
          <TrashIcon class="size-icon" />
        </IconButton>
      </div>
    </Variant>

    <Variant title="Radius">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <IconButton variant="ghost" color="neutral" radius="none" aria-label="Radius none">
          <CopyIcon class="size-icon" />
        </IconButton>
        <IconButton variant="secondary" color="neutral" radius="medium" aria-label="Radius medium">
          <CopyIcon class="size-icon" />
        </IconButton>
        <IconButton variant="solid" color="accent" radius="full" aria-label="Radius full">
          <CopyIcon class="size-icon" />
        </IconButton>
      </div>
    </Variant>

    <Variant title="Sizes">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <IconButton
          v-for="size in SIZES"
          :key="size"
          :size="size"
          variant="ghost"
          color="neutral"
          :aria-label="size"
        >
          <CopyIcon class="size-icon" />
        </IconButton>
      </div>
    </Variant>

    <Variant title="States">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <IconButton variant="ghost" color="neutral" loading aria-label="Loading">
          <CopyIcon class="size-icon" />
        </IconButton>
        <IconButton variant="ghost" color="neutral" disabled aria-label="Disabled">
          <CopyIcon class="size-icon" />
        </IconButton>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { IconButton } from "@pig/ui/button"
import { CopyIcon, TrashIcon } from "@components/icons/index.js"

const VARIANTS = ["solid", "secondary", "outline", "ghost"] as const
const SIZES = ["s", "m"] as const
</script>
