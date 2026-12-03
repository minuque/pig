<template>
  <section class="pane">
    <ScopeToolbar
      :label="t('settings.skills.title')"
      :add-label="t('settings.skills.add')"
      :scope="scope"
      :workspace="workspace"
      :query="query"
      @update:scope="scope = $event"
      @update:query="query = $event"
      @add="creating = true"
    >
      <template #actions>
        <SkillSettingsPopover :state="state" />
      </template>
    </ScopeToolbar>

    <EmptyState
      v-if="state.error.value && !state.view.value"
      :title="t('settings.skills.loadFailedTitle')"
      :description="t('settings.skills.loadFailedBody')"
    >
      <template #art><HairlineArt figure="plug" /></template>
      <template #actions><RetryButton :action="state.refresh" /></template>
    </EmptyState>

    <div v-else-if="state.error.value && !expanded" class="pane-banners">
      <Banner class="pane-banner" color="danger" size="s">
        {{ state.error.value }}
      </Banner>
    </div>

    <section v-for="group in groups" :key="group.dir" class="skill-group">
      <h3 class="group-path">{{ group.dir }}</h3>

      <CardList>
        <SkillRow
          v-for="skill in group.skills"
          :key="skill.filePath"
          :state="state"
          :path="skill.filePath"
          :name="skill.name"
          :description="skill.description"
          :skill="skill"
          :manual-only="skill.disableModelInvocation"
          :warning="collisions.get(skill.name) && t('settings.skills.collision')"
          :warning-title="collisions.get(skill.name)"
          :expanded="expanded === skill.filePath"
          :initial-tab="tab"
          @toggle="toggle(skill.filePath)"
          @removed="expanded = undefined"
        />

        <SkillRow
          v-for="issue in group.issues"
          :key="issue.path"
          :state="state"
          :path="issue.path"
          :name="issue.name || issue.path"
          :description="issue.message"
          :warning="t(`settings.skills.${issue.kind}`)"
          :expandable="issue.kind === 'broken'"
          :expanded="expanded === issue.path"
          :initial-tab="tab"
          @toggle="toggle(issue.path, 'edit')"
          @removed="expanded = undefined"
        />
      </CardList>
    </section>

    <template v-if="state.view.value && !groups.length">
      <EmptyState
        v-if="!query.trim()"
        :title="t('settings.skills.emptyTitle')"
        :description="t('settings.skills.emptyBody')"
      >
        <template #art><HairlineArt figure="stack" /></template>
      </EmptyState>

      <EmptyState
        v-else-if="!inherited.length"
        live
        :title="t('settings.skills.noMatch', { query: query.trim() })"
        :description="t('settings.skills.noMatchBody')"
      >
        <template #art><HairlineArt figure="query" /></template>

        <template #actions>
          <Button type="button" variant="secondary" color="neutral" @click="query = ''">
            {{ t("common.clearSearch") }}
          </Button>
        </template>
      </EmptyState>
    </template>

    <Collapsible v-if="inherited.length" v-model:open="inheritedOpen">
      <CollapsibleTrigger>
        <template #render="{ props: part }">
          <button v-bind="part" type="button" class="fold-trigger">
            <span>{{ t("settings.skills.inheritedMore", { count: inherited.length }) }}</span>
            <ChevronRightIcon class="fold-chevron" :data-open="inheritedOpen ? '' : undefined" />
          </button>
        </template>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <CardList class="fold-body" :aria-label="t('settings.skills.inheritedSection')">
          <SkillRow
            v-for="skill in inherited"
            :key="skill.filePath"
            :state="state"
            :path="skill.filePath"
            :name="skill.name"
            :description="skill.description"
            :manual-only="skill.disableModelInvocation"
            readonly
            :expanded="expanded === skill.filePath"
            @toggle="toggle(skill.filePath)"
            @jump-global="jumpGlobal(skill.filePath)"
          />
        </CardList>
      </CollapsibleContent>
    </Collapsible>

    <SkillNewDialog v-model:open="creating" :state="state" @created="expand($event, 'edit')" />
  </section>
</template>

<script setup lang="ts">
import { computed, inject, onUnmounted, ref, watch } from "vue"
import type { SkillDiagnosticView, SkillView } from "@pig/protocol"

import HairlineArt from "@components/empty/HairlineArt.vue"
import RetryButton from "@components/empty/RetryButton.vue"
import { ChevronRightIcon } from "@components/icons/index.js"
import ScopeToolbar from "@features/settings/components/ScopeToolbar.vue"
import SkillNewDialog from "@features/settings/components/skills/SkillNewDialog.vue"
import SkillRow from "@features/settings/components/skills/SkillRow.vue"
import SkillSettingsPopover from "@features/settings/components/skills/SkillSettingsPopover.vue"
import { SETTINGS_TRAIL } from "@features/settings/hooks/use-settings-dialog.js"
import { useSkills } from "@features/settings/hooks/use-skills.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { CardList } from "@pig/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { EmptyState } from "@pig/ui/empty-state"

defineProps<{ workspace: string | undefined }>()

const { t } = useI18n()
const trail = inject(SETTINGS_TRAIL)
const scope = ref("global")
const state = useSkills(scope)
const query = ref("")
const creating = ref(false)
const inheritedOpen = ref(false)
const expanded = ref<string>()
const tab = ref<"preview" | "edit">("preview")

function expand(path: string, initial: "preview" | "edit") {
  tab.value = initial
  expanded.value = path
}

function toggle(path: string, initial: "preview" | "edit" = "preview") {
  if (expanded.value === path) expanded.value = undefined
  else expand(path, initial)
}

async function jumpGlobal(path: string) {
  scope.value = "global"
  await state.refresh()
  expand(path, "preview")
}

function matches(...parts: string[]) {
  const q = query.value.trim().toLowerCase()
  return !q || parts.join(" ").toLowerCase().includes(q)
}

function rootOf(path: string) {
  const sep = path.includes("\\") ? "\\" : "/"
  return `${path.split(/[\\/]/).slice(0, -2).join(sep)}${sep}`
}

const own = computed(() =>
  (state.view.value?.skills ?? []).filter((s) => matches(s.name, s.description)),
)
const collisions = computed(
  () =>
    new Map(
      (state.view.value?.diagnostics ?? [])
        .filter((d) => d.kind === "collision" && own.value.some((s) => s.name === d.name))
        .map((d) => [d.name ?? "", d.message]),
    ),
)
const groups = computed(() => {
  const map = new Map<string, { dir: string; skills: SkillView[]; issues: SkillDiagnosticView[] }>()
  const groupOf = (path: string) => {
    const dir = rootOf(path)
    const group = map.get(dir) ?? { dir, skills: [], issues: [] }

    map.set(dir, group)
    return group
  }

  for (const skill of own.value) groupOf(skill.filePath).skills.push(skill)

  for (const issue of state.view.value?.diagnostics ?? [])
    if (!collisions.value.has(issue.name ?? "") && matches(issue.name ?? "", issue.path))
      groupOf(issue.path).issues.push(issue)
  return [...map.values()]
})
const inherited = computed(() =>
  (state.view.value?.inherited ?? []).filter((s) => matches(s.name, s.description)),
)

watch(scope, () => (expanded.value = undefined))

watch(
  () => t("settings.skills.title"),
  (label) => {
    if (trail) trail.value = [{ label }]
  },
  { immediate: true },
)

onUnmounted(() => {
  if (trail) trail.value = []
})
</script>

<style scoped>
.pane {
  position: relative;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: var(--space-lg);
  padding-block-end: var(--space-md);
}

.pane-banners {
  position: absolute;
  inset-block-start: var(--space-xs);
  inset-inline: 0;
  z-index: var(--z-sticky);
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  pointer-events: none;
}

.pane-banner {
  pointer-events: auto;
  box-shadow: var(--float-shadow);
}

.skill-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.group-path {
  margin: 0;
  padding-inline: var(--space-md);
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-normal);
}

.fold-chevron {
  flex: none;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.fold-chevron[data-open] {
  transform: rotate(90deg);
}

.fold-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-xs) var(--space-md);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-meta);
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

.fold-trigger:hover .fold-chevron,
.fold-trigger[aria-expanded="true"] .fold-chevron {
  color: var(--fg);
}

.fold-body {
  margin-block-start: var(--space-xs);
}
</style>
