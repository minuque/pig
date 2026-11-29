<template>
  <Story title="Table">
    <Variant v-for="variant in variants" :key="variant" :title="variant">
      <TableRoot :variant="variant" size="s">
        <TableHeader>
          <TableRow>
            <TableCell kind="column-header">指标</TableCell>
            <TableCell kind="column-header">旧</TableCell>
            <TableCell kind="column-header">新</TableCell>
          </TableRow>
        </TableHeader>

        <TableBody>
          <TableRow v-for="row in rows" :key="row.name">
            <TableCell kind="row-header">{{ row.name }}</TableCell>
            <TableCell>{{ row.before }}</TableCell>
            <TableCell>{{ row.after }}</TableCell>
          </TableRow>
        </TableBody>
      </TableRoot>
    </Variant>

    <Variant title="Sizes">
      <div style="display: flex; flex-direction: column; gap: 16px">
        <TableRoot v-for="size in sizes" :key="size" variant="surface" :size="size">
          <TableHeader>
            <TableRow>
              <TableCell kind="column-header">尺寸 ({{ size }})</TableCell>
              <TableCell kind="column-header">旧</TableCell>
              <TableCell kind="column-header">新</TableCell>
            </TableRow>
          </TableHeader>

          <TableBody>
            <TableRow v-for="row in rows" :key="row.name">
              <TableCell kind="row-header">{{ row.name }}</TableCell>
              <TableCell>{{ row.before }}</TableCell>
              <TableCell>{{ row.after }}</TableCell>
            </TableRow>
          </TableBody>
        </TableRoot>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { TableBody, TableCell, TableHeader, TableRoot, TableRow } from "@pig/ui/table"

const variants = ["surface", "ghost"] as const
const sizes = ["s", "m"] as const
const rows = [
  { name: "首帧", before: "54.5ms", after: "56.1ms" },
  { name: "稳态", before: "54.6ms", after: "50.6ms" },
]
</script>
