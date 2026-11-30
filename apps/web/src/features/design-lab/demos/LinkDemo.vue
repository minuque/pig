<template>
  <Story title="Link">
    <Variant title="Weights">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <Link href="#" weight="regular" @click.prevent>Regular</Link>
        <Link href="#" weight="medium" @click.prevent>Medium</Link>
        <Link href="#" weight="bold" @click.prevent>Bold</Link>
      </div>
    </Variant>

    <Variant title="Underline">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <Link href="#" underline="auto" @click.prevent>Auto</Link>
        <Link href="#" underline="always" @click.prevent>Always</Link>
        <Link href="#" underline="hover" @click.prevent>Hover</Link>
        <Link href="#" underline="none" @click.prevent>None</Link>
      </div>
    </Variant>

    <Variant title="Color and truncate">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <Link href="#" color="neutral" @click.prevent>Gray</Link>
        <Link href="#" color="cyan" @click.prevent>Cyan</Link>
        <Link href="#" color="danger" @click.prevent>Red</Link>
        <Link href="#" underline="hover" underline-style="dotted" @click.prevent>
          Dotted underline
        </Link>

        <Link href="#" underline="always" underline-style="dashed" @click.prevent>
          Dashed underline
        </Link>

        <div style="max-width: 200px">
          <Link href="#" truncate @click.prevent>
            A long link label that should be truncated with an ellipsis
          </Link>
        </div>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Link } from "@pig/ui/link"
</script>
