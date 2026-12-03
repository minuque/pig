<template>
  <Collapsible
    :open="open"
    @update:open="(next: boolean) => next !== open && emit('toggleSection', section.key)"
  >
    <template #render="{ props: part }">
      <section
        v-bind="part"
        class="session-section"
        :class="{ 'is-shelf': isShelf, 'is-dragging': Boolean(dragging) }"
        :data-key="section.key"
      >
        <component
          :is="list ? TransferList : 'div'"
          v-bind="list ? { value: list } : {}"
          class="section-body"
        >
          <div
            v-if="isShelf"
            data-drag-flow
            class="section-head"
            :class="{ 'is-dragging': section.kind === 'settled' && dragging }"
          >
            <CollapsibleTrigger>
              <template #render="{ props: trigger }">
                <button v-bind="trigger" class="section-toggle" type="button">
                  <span class="section-label">{{ section.label }}</span>
                  <span class="section-rule" aria-hidden="true"></span>
                  <span class="section-count">{{ section.total }}</span>
                  <ChevronDownIcon class="size-icon-sm section-chevron" />
                </button>
              </template>
            </CollapsibleTrigger>
          </div>

          <div
            v-if="showSettledHint"
            data-drop-hint-box
            class="settled-drop-hint"
            :class="{ 'is-target': dropTarget }"
            aria-hidden="true"
          >
            {{ section.label }}
          </div>

          <CollapsibleContent class="section-panel">
            <div class="section-scroll">
              <TransitionGroup
                :name="motion ? 'list-reveal' : 'none'"
                tag="ul"
                class="section-rows"
              >
                <component
                  :is="list ? TransferItem : 'li'"
                  v-for="session in rows"
                  :key="session.id"
                  v-memo="[
                    session,
                    session.id === highlightedSessionId,
                    pinnedIds.has(session.id),
                    section.kind,
                    runningSince[session.id],
                    cardFootById.get(session.id),
                    swept.has(session.id),
                    list,
                  ]"
                  v-bind="list ? { value: session.id } : {}"
                  class="session-row"
                  :data-id="session.id"
                >
                  <SessionItem
                    :session="session"
                    :active="session.id === highlightedSessionId"
                    :pinned="pinnedIds.has(session.id)"
                    :settled="section.kind === 'settled'"
                    :variant="section.kind === 'settled' ? 'slim' : 'card'"
                    :started-at="runningSince[session.id]"
                    :foot="cardFootById.get(session.id)"
                    :placeholder="session.draft ?? false"
                    :swept="swept.has(session.id)"
                    @navigate="onNavigate"
                    @open="onOpen"
                    @prime="onPrime"
                    @toggle-pinned="onTogglePinned"
                    @rename="onRename"
                    @delete="onDelete"
                    @settle="onSettle"
                    @unsettle="onUnsettle"
                    @discard-draft="onDiscardDraft"
                    @archive="onArchive"
                    @sweep-start="sweepStartHandler(session.id)"
                  />
                </component>

                <li
                  v-if="
                    section.kind === 'settled' &&
                    (section.shown < section.total || (moreBySection[section.key] ?? 0) > 0)
                  "
                  :key="`more:${section.key}`"
                  class="session-row more-row"
                >
                  <button
                    v-if="section.shown < section.total"
                    class="more-button"
                    type="button"
                    @click="emit('revealMore', section.key)"
                  >
                    <ChevronDownIcon class="size-icon-lg more-icon" />
                    {{ t("common.showMore") }}
                  </button>

                  <button
                    v-else
                    class="more-button"
                    type="button"
                    @click="emit('collapseGroup', section.key)"
                  >
                    <ChevronDownIcon class="size-icon-lg more-icon is-up" />
                    {{ t("common.collapse") }}
                  </button>
                </li>
              </TransitionGroup>
            </div>
          </CollapsibleContent>
        </component>
      </section>
    </template>
  </Collapsible>
</template>

<script setup lang="ts">
import { computed, watch } from "vue"
import { useI18n } from "@i18n/index.js"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { TransferItem, TransferList } from "@pig/ui/transfer-lists"
import SessionItem from "@features/session-nav/components/SessionItem.vue"
import { ChevronDownIcon } from "@components/icons/index.js"
import type { SidebarRowFoot, SidebarSection, SidebarSession } from "@features/session-nav/type.js"

const props = defineProps<{
  section: SidebarSection
  highlightedSessionId: string | undefined
  expandedSections: ReadonlySet<string>
  cardFootById: ReadonlyMap<string, SidebarRowFoot>
  pinnedIds: ReadonlySet<string>
  runningSince: Record<string, number>
  list?: string | undefined
  order?: readonly string[] | undefined
  sessionsById: ReadonlyMap<string, SidebarSession>
  motion: boolean
  dragging?: boolean
  dropTarget?: boolean
  swept: ReadonlySet<string>
  moreBySection: Record<string, number>
}>()
const emit = defineEmits<{
  navigate: [cwd: string | undefined]
  open: [id: string]
  prime: [id: string]
  togglePinned: [id: string]
  rename: [id: string, name: string]
  delete: [id: string]
  settle: [id: string]
  unsettle: [id: string]
  discardDraft: [id: string]
  archive: [id: string]
  sweepStart: [sectionKey: string, id: string, event: PointerEvent]
  toggleSection: [key: string]
  revealMore: [key: string]
  collapseGroup: [key: string]
}>()
const { t } = useI18n()
const isShelf = computed(() => props.section.kind === "working" || props.section.kind === "settled")
const open = computed(() => (isShelf.value ? props.expandedSections.has(props.section.key) : true))
const rows = computed<readonly SidebarSession[]>(() =>
  props.order
    ? props.order.flatMap((id) => props.sessionsById.get(id) ?? [])
    : props.section.sessions,
)
const showSettledHint = computed(
  () =>
    props.section.kind === "settled" && props.dragging && (!open.value || rows.value.length === 0),
)

const sweepHandlers = new Map<string, (event: PointerEvent) => void>()

watch(rows, (list) => {
  const active = new Set(list.map((session) => session.id))

  for (const id of sweepHandlers.keys()) if (!active.has(id)) sweepHandlers.delete(id)
})

function onNavigate(cwd?: string) {
  emit("navigate", cwd)
}

function onOpen(id: string) {
  emit("open", id)
}

function onPrime(id: string) {
  emit("prime", id)
}

function onTogglePinned(id: string) {
  emit("togglePinned", id)
}

function onRename(id: string, name: string) {
  emit("rename", id, name)
}

function onDelete(id: string) {
  emit("delete", id)
}

function onSettle(id: string) {
  emit("settle", id)
}

function onUnsettle(id: string) {
  emit("unsettle", id)
}

function onDiscardDraft(id: string) {
  emit("discardDraft", id)
}

function onArchive(id: string) {
  emit("archive", id)
}

function sweepStartHandler(sessionId: string) {
  let handler = sweepHandlers.get(sessionId)

  if (!handler) {
    handler = (event: PointerEvent) => emit("sweepStart", props.section.key, sessionId, event)
    sweepHandlers.set(sessionId, handler)
  }

  return handler
}
</script>

<style scoped>
.session-section {
  flex: none;
  min-width: 0;
}

.session-section.is-shelf,
.is-shelf .section-body,
.is-shelf .section-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.session-section.is-shelf,
.is-shelf .section-panel {
  flex: 0 1 auto;
}

.is-shelf .section-body,
.is-shelf .section-scroll {
  flex: 1 1 auto;
  min-height: 0;
}

.is-shelf .section-scroll {
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
}

.is-shelf .section-head,
.is-shelf .section-scroll {
  padding-inline: var(--space-2xs);
}

.section-head {
  position: relative;
  z-index: var(--z-sticky);
  display: flex;
  align-items: center;
  min-width: 0;
}

.section-head.is-dragging .section-toggle {
  color: var(--fg-secondary);
}

.section-body[data-drop-target] .section-toggle {
  color: var(--accent-text);
}

.settled-drop-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--control-lg);
  margin: var(--space-2xs) var(--space-2xs) 0;
  border: var(--border-width) dashed var(--border-strong);
  border-radius: var(--radius-control);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  pointer-events: none;
  transition:
    border-color var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out);
}

.settled-drop-hint.is-target {
  border-color: var(--accent-solid);
  background: var(--info-subtle);
  color: var(--accent-text);
}

.section-toggle {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
  height: var(--control-md);
  min-width: 0;
  padding-inline: calc(var(--spacing) * 2.5);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-meta--line-height);
  cursor: default;
  user-select: none;
}

.section-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.section-rule {
  flex: 1;
  height: 1px;
  min-width: var(--space-xs);
  visibility: hidden;
}

.section-count {
  flex: none;
  font-weight: var(--font-weight-normal);
  font-variant-numeric: tabular-nums;
}

.section-chevron {
  flex: none;
  margin-inline-end: calc(var(--icon-sm) / -4);
  transition: rotate var(--duration-fast) var(--ease-out);
}

.section-panel {
  interpolate-size: allow-keywords;
  height: auto;
  overflow: visible;
}

.section-panel:is([data-starting-style], [data-ending-style]) {
  height: 0;
  overflow: hidden;
}

.section-toggle[data-closed] .section-chevron {
  rotate: -90deg;
}

.section-rows {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.session-row {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding-block: 2px;
}

.session-row[data-draggable] :deep(.session-card) {
  cursor: pointer;
}

.session-section.is-dragging .session-row[data-dragging] {
  z-index: 0;
}

.session-section.is-dragging .session-row[data-dragging] :deep(.session-card) {
  outline: var(--border-width) dashed var(--accent-solid);
  outline-offset: -1px;
  background: var(--info-subtle);
}

.session-section.is-dragging .session-row[data-dragging] :deep(.session-card > *) {
  visibility: hidden;
}

.more-button {
  display: flex;
  align-items: center;
  gap: calc(var(--spacing) * 2.5);
  width: 100%;
  height: var(--control-lg);
  padding-inline: calc(var(--spacing) * 2.5);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--fg-secondary);
  font-size: var(--text-body);
  line-height: var(--text-body--line-height);
  cursor: default;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out);
}

.more-button:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.more-icon {
  flex: none;
}

.more-icon.is-up {
  rotate: 180deg;
}

@media (prefers-reduced-motion: reduce) {
  .section-chevron,
  .settled-drop-hint {
    transition: none;
  }
}
</style>
