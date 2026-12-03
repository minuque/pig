<template>
  <PreviewDialog v-model:open="open" class="changelog-dialog" :title="t('update.changelog')">
    <MarkdownContent :nodes="nodes" />
  </PreviewDialog>
</template>

<script setup lang="ts">
import { useI18n } from "@i18n/index.js"
import { useGeneralPrefs } from "@features/settings/hooks/use-general-prefs.js"
import PreviewDialog from "@features/preview/index.vue"
import MarkdownContent from "@features/transcript-view/components/markdown/MarkdownContent.vue"
import { useMarkdownNodes } from "@features/transcript-view/hooks/use-markdown-nodes.js"
import changelogZh from "../../../../../../CHANGELOG.md?raw"
import changelogEn from "../../../../../../CHANGELOG.en.md?raw"

const open = defineModel<boolean>("open", { default: false })
const { t } = useI18n()
const { locale } = useGeneralPrefs()
const nodes = useMarkdownNodes({
  text: () => (locale.value === "en" ? changelogEn : changelogZh).replace(/^# .*\r?\n+/, ""),
  streaming: () => false,
  cacheKey: () => `changelog:${locale.value}`,
})
</script>

<style>
.changelog-dialog[data-slot="dialog-content"] {
  width: min(88vw, var(--dialog-width-lg));
  max-width: min(88vw, var(--dialog-width-lg));
  height: clamp(var(--dialog-height-lg-min), 85svh, var(--dialog-height-lg));
  max-height: none;
}
</style>
