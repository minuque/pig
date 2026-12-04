<template>
  <Collapsible :open="open" @update:open="emit('toggle', $event)">
    <template #render="{ props: part }">
      <div
        v-bind="part"
        class="tool-row"
        :class="{ 'is-failed': call.isError, 'is-running': call.running }"
      >
        <div class="tool-row-head" @pointerenter.once="warm" @focusin.once="warm">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button
                v-bind="part"
                type="button"
                class="tool-row-trigger"
                :class="{ 'is-file': Boolean(target.path) }"
              >
                <RollText class="tool-row-text" :text="lineText">
                  <span class="tool-row-line">
                    <span
                      class="tool-row-verb"
                      :class="{ shimmer: Boolean(liveVerb) }"
                      :data-text="liveVerb ?? undefined"
                    >
                      {{ shownVerb }}
                    </span>

                    <span
                      v-if="target.text"
                      class="tool-row-target"
                      :class="{ 'is-openable': openable }"
                      @click="openable && openTarget($event)"
                    >
                      {{ target.text }}
                    </span>

                    <span v-if="readRange" class="tool-row-range">({{ readRange }})</span>
                  </span>
                </RollText>

                <span v-if="lineChange.added || lineChange.removed" class="tool-row-counts">
                  <span v-if="lineChange.added" class="added">
                    <FlowNumber :value="lineChange.added" :format="formatAddedLines" />
                  </span>
                  <span v-if="lineChange.removed" class="removed">
                    <FlowNumber :value="lineChange.removed" :format="formatRemovedLines" />
                  </span>
                </span>
              </button>
            </template>
          </CollapsibleTrigger>

          <span v-if="images.length || duration" class="tool-row-meta">
            <ToolThumbs :images="images" />
            <span v-if="duration" class="tool-row-time">{{ duration }}</span>
          </span>

          <ChevronRightIcon
            class="tool-row-caret"
            :class="{ 'is-open': open }"
            data-icon="inline"
          />
        </div>

        <CollapsibleContent>
          <div class="tool-row-body">
            <ToolTaskBody v-if="tasks.length" :tasks="tasks" />
            <ToolCommandBody v-else-if="variant === 'command'" :call="shownCall" />

            <ToolFileBody
              v-else-if="variant === 'read' || variant === 'edit' || variant === 'search'"
              :call="shownCall"
            />

            <ToolGenericBody v-else :call="shownCall" />
          </div>
        </CollapsibleContent>
      </div>
    </template>
  </Collapsible>
</template>

<script setup lang="ts">
import { computed, inject } from "vue"
import { ChevronRightIcon } from "@components/icons/index.js"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { FlowNumber } from "@pig/ui/flow-number"
import { RollText } from "@pig/ui/roll-text"
import ToolCommandBody from "@features/transcript-view/components/tool/ToolCommandBody.vue"
import ToolFileBody from "@features/transcript-view/components/tool/ToolFileBody.vue"
import ToolGenericBody from "@features/transcript-view/components/tool/ToolGenericBody.vue"
import ToolTaskBody from "@features/transcript-view/components/tool/ToolTaskBody.vue"
import ToolThumbs from "@features/transcript-view/components/tool/ToolThumbs.vue"
import {
  toolCallImages,
  toolCallLiveVerb,
  toolCallTarget,
  toolCallVariant,
  toolCallVerb,
} from "@features/transcript-view/lib/tool-run.js"
import {
  editDiffPreview,
  formatAddedLines,
  formatRemovedLines,
  itemLineChange,
  readToolPreview,
} from "@features/transcript-view/lib/tool-summary.js"
import { openFileKey } from "@features/transcript-view/index.js"
import { toolTasks } from "@features/transcript-view/lib/tool-tasks.js"
import { useColorScheme } from "@features/theme/index.js"
import { formatElapsed } from "@utils/time.js"
import {
  prefetchFullToolOutput,
  TRANSCRIPT_SESSION_ID,
  useFullToolOutput,
} from "@features/transcript-view/hooks/use-full-tool-output.js"
import type { ToolCallView } from "@features/transcript-view/type.js"
import {
  highlightCodeTokens,
  isHighlightable,
} from "@features/transcript-view/lib/code-highlight.js"
import { ensureCustomCodeThemes } from "@features/theme/lib/code-themes.js"
import { toolCommand } from "@features/transcript-view/lib/transcript-format.js"

type CodeTheme = Parameters<typeof highlightCodeTokens>[2]

function warmToolHighlight(call: ToolCallView, codeTheme: CodeTheme): void {
  if (codeTheme === "tokyo-night-light") void ensureCustomCodeThemes().catch(() => {})
  const variant = toolCallVariant(call)

  if (variant === "command") {
    const command = toolCommand(call.input)

    if (command) void highlightCodeTokens(command, "bash", codeTheme).catch(() => {})
    return
  }

  if (variant !== "read" || call.isError || call.running) return
  const { code, language } = readToolPreview(call.input, call.outputText)

  if (isHighlightable(code, language))
    void highlightCodeTokens(code, language, codeTheme).catch(() => {})
}

const props = defineProps<{
  call: ToolCallView
  open: boolean
}>()
const emit = defineEmits<{ toggle: [open: boolean] }>()
const fullCall = useFullToolOutput(
  () => props.call,
  () => props.open,
)
const shownCall = computed(fullCall)
const tasks = computed(() => toolTasks(shownCall.value.details))
const variant = computed(() => toolCallVariant(props.call))
const verb = computed(() => toolCallVerb(props.call))
const liveVerb = computed(() => (props.call.running ? toolCallLiveVerb(props.call) : null))
const shownVerb = computed(() => liveVerb.value ?? verb.value)
const target = computed(() => toolCallTarget(props.call))
const lineText = computed(() => [shownVerb.value, target.value.text].filter(Boolean).join(" "))
const lineChange = computed(() => itemLineChange(props.call.toolName, props.call.input))
const duration = computed(() => {
  const { startedAt, endedAt } = props.call

  if (startedAt === undefined || endedAt === undefined) return ""
  return formatElapsed(endedAt - startedAt)
})
const readLines = computed(() => {
  if (variant.value !== "read" || props.call.running || props.call.isError) return undefined

  if (props.call.outputImages.length) return undefined

  const read = readToolPreview(props.call.input, props.call.outputText)

  if (read.lines.length === 0) return undefined
  return { line: read.startLine, endLine: read.startLine + read.lines.length - 1 }
})
const readRange = computed(() =>
  readLines.value ? `${readLines.value.line}-${readLines.value.endLine}` : "",
)
const fileOpener = inject(openFileKey, undefined)
const openable = computed(() => Boolean(fileOpener && target.value.path))

function openTarget(event: MouseEvent) {
  event.stopPropagation()
  const path = target.value.path

  if (!fileOpener || !path) return
  fileOpener.open({
    path,
    ...readLines.value,
    find: editDiffPreview(props.call.input)?.hunks[0]?.modified || undefined,
  })
}

const images = computed(() => toolCallImages(props.call))
const { codeBlockProps } = useColorScheme()
const sessionId = inject(TRANSCRIPT_SESSION_ID, undefined)

function warm() {
  warmToolHighlight(props.call, codeBlockProps.value.theme)

  if (props.call.truncated) prefetchFullToolOutput(sessionId?.value, props.call.id)
}
</script>

<style scoped>
.tool-row {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.tool-row-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
}

.tool-row-trigger {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-code);
  line-height: var(--text-meta--line-height);
  text-align: start;
  cursor: pointer;
}

.tool-row-trigger::after {
  content: "";
  position: absolute;
  inset: 0;
}

.tool-row-trigger:is(:focus-visible, [aria-expanded="true"]),
.tool-row-head:has(.tool-row-trigger:is(:focus-visible, [aria-expanded="true"])) .tool-row-caret {
  color: var(--fg);
}

@media (hover: hover) {
  .tool-row-trigger:hover,
  .tool-row-head:has(.tool-row-trigger:hover) .tool-row-caret {
    color: var(--fg);
  }
}

.tool-row-text {
  flex: 0 1 auto;
  min-width: 0;
}

.tool-row-line {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  min-width: 0;
}

.tool-row-target {
  position: relative;
  z-index: var(--z-raise);
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-row-trigger.is-file .tool-row-target {
  color: var(--fg);
  font-weight: var(--font-weight-medium);
}

.tool-row-target.is-openable {
  cursor: pointer;
}

.tool-row-target.is-openable:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.tool-row-caret {
  flex: none;
  color: var(--fg-secondary);
  pointer-events: none;
  width: var(--icon-sm);
  height: var(--icon-sm);
  transition: transform var(--duration-fast) var(--ease-out);
}

.tool-row-meta {
  position: relative;
  z-index: var(--z-raise);
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2xs);
  pointer-events: none;
}

.tool-row-time {
  flex: none;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.tool-row-range {
  flex: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.tool-row-verb {
  flex: none;
  white-space: nowrap;
}

.tool-row-caret.is-open {
  transform: rotate(90deg);
}

.tool-row-counts {
  display: flex;
  flex: none;
  gap: var(--space-2xs);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.tool-row-counts .added {
  padding: 0 var(--space-2xs);
  border-radius: var(--radius-min);
  background: var(--success-subtle);
  color: var(--success-text);
}

.tool-row-counts .removed {
  padding: 0 var(--space-2xs);
  border-radius: var(--radius-min);
  background: var(--danger-subtle);
  color: var(--danger-text);
}

.added {
  color: var(--success-text);
}

.removed {
  color: var(--danger-text);
}

.is-failed .tool-row-verb {
  color: var(--danger-text);
}

.tool-row-body {
  min-width: 0;
  padding-block-start: var(--space-xs);
  font-size: var(--text-meta);
  line-height: var(--text-code-line);
}

@media (prefers-reduced-motion: reduce) {
  .tool-row-caret {
    transition: none;
  }
}
</style>
