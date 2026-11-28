<template>
  <section class="ask-record" :aria-label="title">
    <header class="title">
      <MessageCircleQuestionIcon class="title-icon" aria-hidden="true" />
      {{ title }}
    </header>

    <dl class="lines">
      <Collapsible v-for="(line, index) in row.lines" :key="index" class="line">
        <dt v-if="line.others.length">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button v-bind="part" type="button" class="question toggle">
                <span>{{ line.question }}</span>
                <ChevronRightIcon class="chevron size-icon" aria-hidden="true" />
              </button>
            </template>
          </CollapsibleTrigger>
        </dt>

        <dt v-else class="question">{{ line.question }}</dt>

        <dd class="answer">
          <span class="chosen">{{ line.chosen }}</span>

          <CollapsibleContent v-if="line.others.length">
            <ul class="others">
              <li v-for="other in line.others" :key="other">{{ other }}</li>
            </ul>
          </CollapsibleContent>
        </dd>
      </Collapsible>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { ChevronRightIcon, MessageCircleQuestionIcon } from "@components/icons/index.js"
import { useI18n } from "@i18n/index.js"
import type { AskRecordRow } from "@features/transcript-view/type.js"

const props = defineProps<{ row: AskRecordRow }>()
const { t } = useI18n()
const title = computed(() => t("transcript.askAnswered", { count: props.row.lines.length }))
</script>

<style scoped>
.ask-record {
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-card);
  background-color: var(--bg-surface);
  background-clip: padding-box;
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
}

.title {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-xs) var(--space-sm);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
}

.title-icon {
  width: var(--icon-md);
  height: var(--icon-md);
  color: var(--info-text);
}

.lines {
  margin: 0;
}

.line {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  padding: var(--space-xs) var(--space-sm);
  box-shadow: var(--separator-top);
}

.question {
  color: var(--fg-muted);
}

.toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xs);
  inline-size: 100%;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.toggle:hover,
.toggle[aria-expanded="true"] {
  color: var(--fg-secondary);
}

.chevron {
  flex: none;
  transition: transform var(--duration-fast) var(--ease-out);
}

.toggle[aria-expanded="true"] .chevron {
  transform: rotate(90deg);
}

.answer {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  min-width: 0;
  margin: 0;
}

.chosen {
  color: var(--fg);
  font-weight: var(--font-weight-medium);
}

.others {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  margin: 0;
  padding: var(--space-2xs) 0 0;
  list-style: none;
  color: var(--fg-muted);
}

@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
