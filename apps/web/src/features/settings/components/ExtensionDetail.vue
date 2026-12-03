<template>
  <section class="pane">
    <div v-if="loading" class="state">
      <Spinner size="s" :label="t('settings.extensions.loading')" />
    </div>

    <Banner v-else-if="error" color="danger" variant="surface" size="s">{{ error }}</Banner>

    <template v-else-if="detail">
      <section v-if="detail.readme" class="readme">
        <MarkdownContent :nodes="nodes" />
      </section>

      <section v-if="detail.loaded" class="group">
        <h2 class="group-title">{{ t("settings.extensions.capabilities") }}</h2>

        <p v-if="!capabilities.length" class="desc empty">
          {{ t("settings.extensions.noCapabilities") }}
        </p>

        <CardList v-else>
          <CardRow v-for="item in capabilities" :key="item.key" class="row">
            <div class="copy">
              <div class="title">
                <h3 class="label mono">{{ item.label }}</h3>
                <Badge size="s" variant="soft" color="neutral">{{ item.kind }}</Badge>
              </div>

              <p v-if="item.description" class="desc">{{ item.description }}</p>
            </div>
          </CardRow>
        </CardList>
      </section>

      <section class="group">
        <Collapsible v-model:open="sourceOpen">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button v-bind="part" type="button" class="fold-trigger">
                <span>{{ t("settings.extensions.source") }}</span>
                <ChevronRightIcon class="fold-chevron" :data-open="sourceOpen ? '' : undefined" />
              </button>
            </template>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <div class="source">
              <nav class="files" :aria-label="t('settings.extensions.files')">
                <button
                  v-for="file in detail.files"
                  :key="file"
                  type="button"
                  class="file"
                  :aria-current="file === current ? 'true' : undefined"
                  @click="current = file"
                >
                  {{ file }}
                </button>
              </nav>

              <FileTextView
                class="code"
                :source="`${scope}:${item.path}`"
                :file="current"
                :read="(file) => readExtensionFile(scope, item.path, file)"
              />
            </div>
          </CollapsibleContent>
        </Collapsible>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue"
import type { ExtensionDetailView, ExtensionView } from "@pig/protocol"
import { getExtensionDetail, readExtensionFile } from "@client/agent-config.js"
import { errorMessage } from "@client/http.js"
import { ChevronRightIcon } from "@components/icons/index.js"
import FileTextView from "@features/settings/components/FileTextView.vue"
import MarkdownContent from "@features/transcript-view/components/markdown/MarkdownContent.vue"
import { useMarkdownNodes } from "@features/transcript-view/hooks/use-markdown-nodes.js"
import { useI18n } from "@i18n/index.js"
import { Badge } from "@pig/ui/badge"
import { Banner } from "@pig/ui/banner"
import { CardList, CardRow } from "@pig/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { Spinner } from "@pig/ui/spinner"

const props = defineProps<{ scope: string; item: ExtensionView }>()
const { t, locale } = useI18n()
const detail = shallowRef<ExtensionDetailView>()
const loading = ref(false)
const error = ref<string>()
const current = ref<string>()
const sourceOpen = ref(false)

const nodes = useMarkdownNodes({
  text: () => detail.value?.readme ?? "",
  streaming: () => false,
  cacheKey: () =>
    `extension:${props.item.path}:${locale.value}:${detail.value?.readme.length ?? 0}`,
})

const capabilities = computed(() => [
  ...(detail.value?.tools ?? []).map((tool) => ({
    key: `tool:${tool.name}`,
    label: tool.name,
    kind: t("settings.extensions.tool"),
    description: tool.description,
  })),
  ...(detail.value?.commands ?? []).map((command) => ({
    key: `command:${command.name}`,
    label: `/${command.name}`,
    kind: t("settings.extensions.command"),
    description: command.description,
  })),
])

watch(
  () => props.item.path,
  () => {
    sourceOpen.value = false
  },
)

watch(
  () => [props.scope, props.item.path, locale.value] as const,
  async ([scope, path, lang]) => {
    loading.value = true
    error.value = undefined

    try {
      const next = await getExtensionDetail(scope, path, lang)

      if (path !== props.item.path) return
      detail.value = next
      current.value = next.entry
    } catch (cause) {
      error.value = errorMessage(cause)
    } finally {
      loading.value = false
    }
  },
  { immediate: true },
)
</script>

<style scoped src="./pane.css"></style>

<style scoped>
.state {
  display: flex;
  justify-content: center;
  padding-block: var(--space-2xl);
}

.readme {
  padding-inline: var(--space-md);
}

.empty {
  padding-inline: var(--space-md);
}

.mono {
  font-family: var(--font-mono);
}

.fold-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  align-self: flex-start;
  padding: var(--space-xs) var(--space-md);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-title);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-title--line-height);
  cursor: pointer;
}

.fold-trigger:hover,
.fold-trigger[aria-expanded="true"] {
  color: var(--fg);
}

.fold-trigger:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}

.fold-chevron {
  flex: none;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.fold-trigger:hover .fold-chevron,
.fold-trigger[aria-expanded="true"] .fold-chevron {
  color: var(--fg);
}

.fold-chevron[data-open] {
  transform: rotate(90deg);
}

.source {
  display: flex;
  gap: var(--space-sm);
  min-block-size: 0;
  padding-block-start: var(--space-xs);
}

.files {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-2xs);
  inline-size: 12rem;
  max-block-size: 62svh;
  overflow: auto;
  scrollbar-color: transparent transparent;
}

.files:is(:hover, :focus-within) {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.file {
  overflow: hidden;
  padding: var(--space-2xs) var(--space-xs);
  border-radius: var(--radius-control);
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  text-align: start;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.file[aria-current="true"] {
  background: var(--bg-selected);
  color: var(--fg);
}

.code {
  flex: 1;
  min-inline-size: 0;
}
</style>
