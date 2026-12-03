<template>
  <Card class="file-panel" :aria-label="t('files.title')" aria-busy="true">
    <template #render="{ props: part }">
      <section v-bind="part">
        <header class="file-panel-head">
          <Skeleton loading width="28px" height="28px" />
          <Skeleton loading width="120px" height="24px" />
          <Skeleton class="loading-end" loading width="28px" height="28px" />
        </header>

        <div class="file-panel-body">
          <Spinner size="m" />
        </div>
      </section>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import { Card } from "@pig/ui/card"
import { Skeleton } from "@pig/ui/skeleton"
import { Spinner } from "@pig/ui/spinner"

const { t } = useI18n()
</script>

<style scoped>
.file-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-block-size: 0;
  padding: 0;
  background: var(--bg-surface);
}

.file-panel-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-2xs) var(--space-xs);
  border-block-end: var(--border-width) solid var(--border-subtle);
}

.loading-end {
  margin-inline-start: auto;
}

.file-panel-body {
  display: grid;
  flex: 1;
  place-items: center;
  min-block-size: 0;
}
</style>
