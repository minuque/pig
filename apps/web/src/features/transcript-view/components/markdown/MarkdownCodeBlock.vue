<template>
  <MarkdownMermaid v-if="fence.language === 'mermaid'" :source="code" :live="live" />

  <CodeCard v-else class="code-block">
    <div class="code-header">
      <LanguageIcon :language="fence.language" />

      <span v-if="fence.isFileReference" class="fence-file" :title="fence.filePath ?? undefined">
        <span class="fence-name">{{ fence.fileName }}</span>
        <span v-if="fence.directory" class="fence-dir">{{ fence.directory }}</span>
        <span v-if="fence.lineRange" class="fence-lines">{{ fence.lineRange }}</span>
      </span>

      <CopyButton :text="code" :label="t('transcript.copyCode')" />
    </div>

    <div class="code-body">
      <template v-for="(line, index) in lines" :key="index">
        <code v-if="tokens[index]" v-token-line="tokens[index]" class="code-line" />
        <code v-else class="code-line">{{ line }}</code>
      </template>
    </div>
  </CodeCard>
</template>

<script setup lang="ts">
import { computed, inject, shallowRef, watch } from "vue"
import type { ElementNode } from "comark"
import { textContent } from "comark/utils"
import { useI18n } from "@i18n/index.js"
import { LanguageIcon } from "@components/icons/index.js"
import CodeCard from "@features/transcript-view/components/CodeCard.vue"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"
import MarkdownMermaid from "@features/transcript-view/components/markdown/MarkdownMermaid.vue"
import { LIVE_BLOCK } from "@features/transcript-view/components/markdown/live-block.js"
import {
  highlightCodeTokens,
  type CodeTokens,
  vTokenLine,
} from "@features/transcript-view/lib/code-highlight.js"
import { useColorScheme } from "@features/theme/index.js"

interface CodeFenceInfo {
  language: string
  isFileReference: boolean
  filePath: string | null
  fileName: string | null
  directory: string | null
  lineRange: string | null
}

const CODE_REFERENCE = /^(\d+):(\d+):(.+)$/
const EXTENSION_LANGUAGE: Record<string, string> = {
  bash: "bash",
  cjs: "javascript",
  css: "css",
  go: "go",
  html: "html",
  js: "javascript",
  json: "json",
  jsx: "jsx",
  md: "markdown",
  mjs: "javascript",
  py: "python",
  rs: "rust",
  scss: "scss",
  sh: "bash",
  sql: "sql",
  toml: "toml",
  ts: "typescript",
  tsx: "tsx",
  vue: "vue",
  xml: "xml",
  yaml: "yaml",
  yml: "yaml",
}

function basename(filePath: string): string {
  const parts = filePath.split(/[/\\]/)
  return parts[parts.length - 1] || filePath
}

function directoryFromPath(filePath: string, fileName: string): string | null {
  const dir = filePath
    .slice(0, Math.max(0, filePath.length - fileName.length))
    .replace(/[/\\]+$/, "")
  return dir.length > 0 ? dir : null
}

function extensionLanguage(fileName: string): string {
  const dot = fileName.lastIndexOf(".")

  if (dot <= 0 || dot === fileName.length - 1) return "text"
  return EXTENSION_LANGUAGE[fileName.slice(dot + 1).toLowerCase()] ?? "text"
}

function fileReference(filePath: string, lineRange: string | null): CodeFenceInfo {
  const fileName = basename(filePath)
  return {
    language: extensionLanguage(fileName),
    isFileReference: true,
    filePath,
    fileName,
    directory: directoryFromPath(filePath, fileName),
    lineRange,
  }
}

function looksLikeFileName(info: string): boolean {
  const dot = info.lastIndexOf(".")

  if (dot <= 0 || info.includes("/") || info.includes("\\")) return false
  const ext = info.slice(dot + 1).toLowerCase()
  return EXTENSION_LANGUAGE[ext] !== undefined
}

function parseCodeFenceInfo(rawInfo: string): CodeFenceInfo {
  const info = rawInfo.trim()
  const reference = info.match(CODE_REFERENCE)

  if (reference) {
    const start = reference[1] ?? ""
    const end = reference[2] ?? ""
    const filePath = reference[3] ?? ""
    const lineRange = start === end ? start : `${start}-${end}`
    return fileReference(filePath, lineRange)
  }

  if (info.includes("/") || info.includes("\\") || looksLikeFileName(info)) {
    return fileReference(info, null)
  }

  return {
    language: info.length > 0 ? info : "text",
    isFileReference: false,
    filePath: null,
    fileName: null,
    directory: null,
    lineRange: null,
  }
}

const HIGHLIGHT_MAX_CHARS = 100_000
const props = defineProps<{ __node: ElementNode; language?: string }>()
const { t } = useI18n()
const { codeBlockProps } = useColorScheme()
const liveBlock = inject(LIVE_BLOCK, undefined)
const live = computed(() => liveBlock?.value === props.__node)
const fence = computed(() => parseCodeFenceInfo(props.language ?? ""))
const code = computed(() => textContent(props.__node))
const lines = computed(() => code.value.split("\n"))
const tokens = shallowRef<CodeTokens>([])

watch(
  [code, live, () => fence.value.language, () => codeBlockProps.value.theme],
  async ([text, isLive, language, theme], _, onCleanup) => {
    let active = true
    onCleanup(() => (active = false))

    if (isLive || text.length > HIGHLIGHT_MAX_CHARS) return

    try {
      const next = await highlightCodeTokens(text, language, theme)

      if (active) tokens.value = next
    } catch {
      if (active) tokens.value = []
    }
  },
  { immediate: true },
)
</script>

<style scoped>
.code-block {
  --card-background-color: var(--bg-surface);
}

.code-header {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  padding: var(--space-2xs) var(--space-2xs) var(--space-2xs) var(--space-sm);
}

.code-header :deep(.copy-button) {
  position: static;
  margin-inline-start: auto;
}

.fence-file {
  display: inline-flex;
  align-items: baseline;
  min-width: 0;
  gap: 0.4em;
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  line-height: 1.4;
  color: var(--fg);
  text-autospace: no-autospace;
  text-spacing-trim: space-all;
}

.fence-name {
  flex: none;
  font-weight: var(--font-weight-medium);
}

.fence-dir {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fence-lines {
  flex: none;
  font-variant-numeric: tabular-nums;
}

.code-body {
  padding: 0 var(--space-sm) var(--space-sm);
  overflow-x: auto;
  font-family: var(--font-mono);
  font-size: var(--text-code);
  line-height: var(--text-code-line);
  text-autospace: no-autospace;
  text-spacing-trim: space-all;
}

.code-line {
  display: block;
  min-height: var(--text-code-line);
  font: inherit;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
