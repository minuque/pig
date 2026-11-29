<template>
  <Story title="Button">
    <Variant title="Variants">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <Button variant="solid">Solid</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
      </div>
    </Variant>

    <Variant title="Colors">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <Button color="accent" variant="solid">Accent solid</Button>
        <Button color="accent" variant="secondary">Accent secondary</Button>
        <Button color="accent" variant="outline">Accent outline</Button>
        <Button color="accent" variant="ghost">Accent ghost</Button>
        <Button color="neutral" variant="secondary">Neutral secondary</Button>
        <Button color="neutral" variant="outline">Neutral outline</Button>
        <Button color="neutral" variant="ghost">Neutral ghost</Button>
        <Button color="danger" variant="solid">Danger solid</Button>
        <Button color="danger" variant="outline">Danger outline</Button>
        <Button color="danger" variant="ghost">Danger ghost</Button>
      </div>
    </Variant>

    <Variant title="Sizes">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <Button size="s">Small</Button>
        <Button size="m">Medium</Button>
      </div>
    </Variant>

    <Variant title="Radius">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <Button variant="secondary" radius="none">None</Button>
        <Button variant="secondary" radius="small">Small</Button>
        <Button variant="secondary" radius="medium">Medium</Button>
        <Button variant="secondary" radius="large">Large</Button>
        <Button variant="solid" radius="full">Full</Button>
      </div>
    </Variant>

    <Variant title="States">
      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
        <Button variant="solid">Default</Button>
        <Button variant="solid" loading>Loading</Button>
        <Button variant="solid" disabled>Disabled</Button>
        <Button variant="outline" loading>Loading</Button>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button } from "@pig/ui/button"
</script>
