<template>
  <Dialog :open="open" :close-on-outside-press="false" @update:open="emit('update:open', $event)">
    <DialogContent
      class="settings-dialog"
      bleed
      :show-close-button="false"
      initial-focus="content"
      @keydown="onShellKeydown"
    >
      <DialogTitle class="sr-only">{{ t("settings.title") }}</DialogTitle>

      <div class="settings-shell">
        <nav class="settings-nav" :aria-label="t('settings.title')">
          <Command v-model:query="query" :filter="false" @action="openResultByKey">
            <TextFieldRoot size="m" class="settings-search">
              <template #input="{ props: field }">
                <CommandInput
                  ref="searchInput"
                  v-bind="field"
                  type="text"
                  :placeholder="t('settings.search')"
                  :aria-label="t('settings.search')"
                  @keydown.escape="onSearchEscape"
                />
              </template>

              <TextFieldSlot side="left">
                <SearchIcon class="size-icon-lg" />
              </TextFieldSlot>

              <TextFieldSlot side="right">
                <IconButton
                  v-if="searching"
                  type="button"
                  size="s"
                  variant="ghost"
                  color="neutral"
                  class="search-clear"
                  :aria-label="t('settings.clearSearch')"
                  @click="clearSearch(true)"
                >
                  <XIcon class="size-icon-sm" />
                </IconButton>

                <Kbd v-else class="search-kbd" size="s">/</Kbd>
              </TextFieldSlot>
            </TextFieldRoot>

            <template v-if="searching">
              <CommandEmpty class="settings-search-empty">
                {{ t("settings.searchEmpty", { query: query.trim() }) }}
              </CommandEmpty>

              <CommandList :aria-label="t('settings.search')">
                <CommandItem
                  v-for="result in results"
                  :key="resultKey(result)"
                  :value="resultKey(result)"
                  class="search-result"
                >
                  <span class="result-title">{{ result.title }}</span>
                  <span class="result-section">{{ result.section }}</span>
                </CommandItem>
              </CommandList>
            </template>
          </Command>

          <template v-if="!searching">
            <button
              v-for="item in tabs"
              :key="item.id"
              class="nav-item"
              :class="{ on: active === item.id }"
              type="button"
              :aria-current="active === item.id ? 'page' : undefined"
              @click="select(item.id)"
            >
              <component :is="item.icon" class="size-icon-lg" />
              <span class="nav-label">{{ item.label }}</span>
              <span
                v-if="item.id === 'about' && updatePending"
                class="nav-dot"
                :aria-label="t('update.newVersion')"
              />
            </button>
          </template>
        </nav>

        <div class="settings-right">
          <header class="settings-head">
            <nav class="settings-crumbs" :aria-label="t('settings.title')">
              <template v-for="(crumb, index) in crumbs" :key="`${index}-${crumb.label}`">
                <span v-if="index > 0" class="crumb-sep" aria-hidden="true">/</span>

                <Link
                  v-if="crumb.action"
                  type="button"
                  color="neutral"
                  underline="none"
                  class="crumb"
                  @click="crumb.action()"
                >
                  <template #render="{ props: part }">
                    <button v-bind="part">{{ crumb.label }}</button>
                  </template>
                </Link>

                <span
                  v-else
                  class="crumb"
                  :aria-current="index === crumbs.length - 1 ? 'page' : undefined"
                >
                  {{ crumb.label }}
                </span>
              </template>
            </nav>

            <DialogClose>
              <template #render="{ props: part }">
                <IconButton
                  v-bind="part"
                  type="button"
                  size="m"
                  variant="ghost"
                  color="neutral"
                  class="settings-close"
                  :aria-label="t('common.close')"
                >
                  <XIcon class="size-icon" />
                </IconButton>
              </template>
            </DialogClose>
          </header>

          <div
            ref="scroller"
            class="settings-scroll"
            :class="{ 'is-fixed-pane': active === 'archive' || active === 'models' }"
          >
            <div class="settings-scroll-content">
              <div ref="body" class="settings-body">
                <GeneralPane v-if="active === 'general'" :refresh-models="refreshModels" />
                <AppearancePane v-else-if="active === 'appearance'" />
                <WorkspacesPane
                  v-else-if="active === 'workspaces' && workspaces"
                  :controller="workspaces"
                />
                <ShortcutsPane v-else-if="active === 'shortcuts'" />
                <NotificationsPane v-else-if="active === 'notifications'" />
                <ArchivePane v-else-if="active === 'archive' && archive" :controller="archive" />
                <AboutPane v-else-if="active === 'about'" />
                <McpPane v-else-if="active === 'mcp'" :workspace="workspace" />
                <SkillsPane v-else-if="active === 'skills'" :workspace="workspace" />
                <PromptsPane v-else-if="active === 'prompts'" :workspace="workspace" />
                <ExtensionsPane v-else-if="active === 'extensions'" :workspace="workspace" />
                <ModelsPane v-else :refresh-models="refreshModels" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  provide,
  ref,
  useTemplateRef,
  watch,
  type AsyncComponentLoader,
} from "vue"
import { useI18n } from "@i18n/index.js"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@pig/ui/dialog"
import {
  ArchiveIcon,
  BellIcon,
  FolderIcon,
  XIcon,
  HammerIcon,
  KeyboardIcon,
  InfoIcon,
  LayersIcon,
  NotepadTextIcon,
  ZapIcon,
  SearchIcon,
  PaletteIcon,
  PuzzleIcon,
  SlidersHorizontalIcon,
} from "@components/icons/index.js"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@pig/ui/command"
import { Kbd } from "@pig/ui/kbd"
import { Link } from "@pig/ui/link"
import { IconButton } from "@pig/ui/button"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"
const paneLoaders = {
  general: () => import("./GeneralPane.vue"),
  appearance: () => import("./AppearancePane.vue"),
  workspaces: () => import("./WorkspacesPane.vue"),
  shortcuts: () => import("./ShortcutsPane.vue"),
  models: () => import("./models/ModelsPane.vue"),
  mcp: () => import("./mcp/McpPane.vue"),
  skills: () => import("./skills/SkillsPane.vue"),
  prompts: () => import("./prompts/PromptsPane.vue"),
  extensions: () => import("./ExtensionsPane.vue"),
  notifications: () => import("./NotificationsPane.vue"),
  archive: () => import("./ArchivePane.vue"),
  about: () => import("./AboutPane.vue"),
} satisfies Record<Pane, AsyncComponentLoader>
const AboutPane = defineAsyncComponent(paneLoaders.about)
const AppearancePane = defineAsyncComponent(paneLoaders.appearance)
const ArchivePane = defineAsyncComponent(paneLoaders.archive)
const ExtensionsPane = defineAsyncComponent(paneLoaders.extensions)
const GeneralPane = defineAsyncComponent(paneLoaders.general)
const McpPane = defineAsyncComponent(paneLoaders.mcp)
const ModelsPane = defineAsyncComponent(paneLoaders.models)
const NotificationsPane = defineAsyncComponent(paneLoaders.notifications)
const PromptsPane = defineAsyncComponent(paneLoaders.prompts)
const ShortcutsPane = defineAsyncComponent(paneLoaders.shortcuts)
const SkillsPane = defineAsyncComponent(paneLoaders.skills)
const WorkspacesPane = defineAsyncComponent(paneLoaders.workspaces)
import type { ArchiveController } from "@features/settings/lib/archive-view.js"
import type { WorkspacesController } from "@features/settings/lib/workspaces-view.js"
import { piSettingsSearchEntries } from "@features/settings/lib/pi-settings-search.js"
import { matchSettings, type SettingsSearchEntry } from "@features/settings/lib/settings-search.js"
import { shortcutSearchEntries } from "@features/settings/lib/shortcut-view.js"

import type {
  SettingsCrumb,
  SettingsRevealTarget,
  SettingsPane as Pane,
} from "@features/settings/hooks/use-settings-dialog.js"
import { SETTINGS_REVEAL, SETTINGS_TRAIL } from "@features/settings/hooks/use-settings-dialog.js"
import { fadeSwap } from "@utils/motion.js"
import { useAppUpdate } from "@features/settings/hooks/use-app-update.js"

const props = defineProps<{
  open: boolean
  initialPane?: Pane | undefined
  refreshModels?: (() => Promise<void>) | undefined
  archive?: ArchiveController | undefined
  workspaces?: WorkspacesController | undefined
  workspace?: string | undefined
}>()
const emit = defineEmits<{ "update:open": [open: boolean] }>()
const { t } = useI18n()
const { pending: updatePending } = useAppUpdate()
const active = ref<Pane>(props.initialPane ?? "general")
const scroller = useTemplateRef<HTMLElement>("scroller")
const trail = ref<SettingsCrumb[]>([])
const reveal = ref<SettingsRevealTarget>()
let revealSeq = 0

provide(SETTINGS_TRAIL, trail)
provide(SETTINGS_REVEAL, reveal)

const tabs = computed<{ id: Pane; label: string; icon: typeof SlidersHorizontalIcon }[]>(() => [
  {
    id: "general",
    label: t("settings.general"),
    icon: SlidersHorizontalIcon,
  },
  { id: "appearance", label: t("settings.appearance"), icon: PaletteIcon },
  { id: "shortcuts", label: t("settings.shortcuts.title"), icon: KeyboardIcon },
  ...(props.workspaces
    ? [{ id: "workspaces" as const, label: t("settings.workspaces.title"), icon: FolderIcon }]
    : []),
  { id: "models", label: t("settings.models.title"), icon: LayersIcon },
  { id: "mcp", label: t("settings.mcp.title"), icon: HammerIcon },
  { id: "skills", label: t("settings.skills.title"), icon: ZapIcon },
  { id: "prompts", label: t("settings.prompts.title"), icon: NotepadTextIcon },
  { id: "extensions", label: t("settings.extensions.title"), icon: PuzzleIcon },
  { id: "notifications", label: t("settings.notifications"), icon: BellIcon },
  ...(props.archive
    ? [{ id: "archive" as const, label: t("settings.archive.title"), icon: ArchiveIcon }]
    : []),
  { id: "about", label: t("settings.about"), icon: InfoIcon },
])
const crumbs = computed<SettingsCrumb[]>(() => {
  const base: SettingsCrumb[] = [{ label: t("settings.title") }]
  const items = trail.value.length
    ? trail.value
    : [{ label: tabs.value.find((item) => item.id === active.value)?.label ?? "" }]
  return [...base, ...items]
})
const query = ref("")
const searchInput = useTemplateRef<{ $el: HTMLInputElement }>("searchInput")
const searchEntries = computed<SettingsSearchEntry[]>(() => [
  {
    id: "setting-user-name",
    pane: "general",
    title: t("settings.userName"),
    section: t("settings.interface"),
  },
  {
    id: "setting-language",
    pane: "general",
    title: t("settings.language"),
    section: t("settings.interface"),
  },
  {
    id: "setting-default-model",
    pane: "general",
    title: t("settings.models.defaultModel"),
    section: t("settings.models.title"),
  },
  {
    id: "setting-default-thinking",
    pane: "general",
    title: t("settings.models.defaultThinking"),
    section: t("settings.models.title"),
  },
  ...piSettingsSearchEntries(t),
  {
    id: "setting-theme",
    pane: "appearance",
    title: t("settings.scheme"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-palette",
    pane: "appearance",
    title: t("settings.palette"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-code-theme",
    pane: "appearance",
    title: t("settings.codeTheme"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-ui-font",
    pane: "appearance",
    title: t("settings.uiFont"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-contrast",
    pane: "appearance",
    title: t("settings.contrast"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-code-font",
    pane: "appearance",
    title: t("settings.codeFont"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-code-size",
    pane: "appearance",
    title: t("settings.codeSize"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-chat-width",
    pane: "appearance",
    title: t("settings.chatWidth"),
    section: t("settings.appearance"),
  },
  {
    id: "setting-hide-thinking",
    pane: "appearance",
    title: t("settings.hideThinking"),
    section: t("settings.appearance"),
    keywords: t("settings.hideThinkingSearchKeywords"),
  },
  {
    id: "",
    pane: "workspaces",
    title: t("settings.workspaces.title"),
    section: t("settings.workspaces.title"),
    keywords: t("settings.workspaces.searchKeywords"),
  },
  {
    id: "",
    pane: "models",
    title: t("settings.models.providers"),
    section: t("settings.models.title"),
    keywords: t("settings.models.searchKeywords"),
  },
  {
    id: "",
    pane: "mcp",
    title: t("settings.mcp.title"),
    section: t("settings.mcp.title"),
    keywords: t("settings.mcp.searchKeywords"),
  },
  {
    id: "",
    pane: "skills",
    title: t("settings.skills.title"),
    section: t("settings.skills.title"),
    keywords: t("settings.skills.searchKeywords"),
  },
  {
    id: "",
    pane: "prompts",
    title: t("settings.prompts.title"),
    section: t("settings.prompts.title"),
    keywords: t("settings.prompts.searchKeywords"),
  },
  {
    id: "",
    pane: "extensions",
    title: t("settings.extensions.title"),
    section: t("settings.extensions.title"),
    keywords: t("settings.extensions.searchKeywords"),
  },
  {
    id: "",
    pane: "shortcuts",
    title: t("settings.shortcuts.title"),
    section: t("settings.shortcuts.title"),
    keywords: t("settings.shortcuts.searchKeywords"),
  },
  ...shortcutSearchEntries(t),
  {
    id: "setting-notify-system",
    pane: "notifications",
    title: t("settings.notifySystem"),
    section: t("settings.notifications"),
  },
  {
    id: "setting-notify-input",
    pane: "notifications",
    title: t("settings.notifyInput"),
    section: t("settings.notifications"),
  },
  {
    id: "setting-notify-error",
    pane: "notifications",
    title: t("settings.notifyError"),
    section: t("settings.notifications"),
  },
  {
    id: "setting-notify-sound",
    pane: "notifications",
    title: t("settings.notifySound"),
    section: t("settings.notifications"),
  },
  {
    id: "setting-auto-update",
    pane: "about",
    title: t("update.auto"),
    section: t("settings.about"),
  },
  {
    id: "",
    pane: "about",
    title: t("update.checkForUpdates"),
    section: t("settings.about"),
  },
  {
    id: "setting-changelog",
    pane: "about",
    title: t("update.changelog"),
    section: t("settings.about"),
  },
  ...(props.archive
    ? [
        {
          id: "setting-archive",
          pane: "archive" as const,
          title: t("settings.archive.title"),
          section: t("settings.archive.title"),
          keywords: t("settings.archive.searchKeywords"),
        },
      ]
    : []),
])
const results = computed(() => matchSettings(searchEntries.value, query.value))
const searching = computed(() => query.value.trim().length > 0)

function clearSearch(focus = false) {
  query.value = ""

  if (focus) searchInput.value?.$el.focus()
}

function onSearchEscape(event: KeyboardEvent) {
  if (searching.value) event.stopPropagation()
}

function resultKey(result: SettingsSearchEntry): string {
  return `${result.pane}-${result.title}`
}

function openResultByKey(key: string) {
  const item = results.value.find((result) => resultKey(result) === key)

  if (item) void openResult(item)
}

async function openResult(item: SettingsSearchEntry) {
  const delegateReveal = item.pane === "general" && Boolean(item.id)

  reveal.value = delegateReveal
    ? { id: item.id, advanced: item.advanced, seq: ++revealSeq }
    : undefined
  await paneLoaders[item.pane]()
  active.value = item.pane
  query.value = ""

  if (item.advanced) return
  await nextTick()
  await Promise.resolve()
  await nextTick()
  const root = scroller.value

  if (!root) return

  const target = item.id ? root.querySelector<HTMLElement>(`#${item.id}`) : null

  if (!target) {
    if (!delegateReveal) root.scrollTo({ top: 0 })
    return
  }

  if (delegateReveal) reveal.value = undefined
  target.scrollIntoView({ block: "center" })
  target.classList.add("is-settings-flash")
  target.addEventListener("animationend", () => target.classList.remove("is-settings-flash"), {
    once: true,
  })
}

function onShellKeydown(event: KeyboardEvent) {
  if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return
  const target = event.target

  if (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
  ) {
    return
  }

  event.preventDefault()
  searchInput.value?.$el.focus()
}

function select(pane: Pane) {
  reveal.value = undefined
  active.value = pane
}

function resetScroll() {
  scroller.value?.scrollTo({ top: 0 })
}

watch(
  () => props.open,
  async (open) => {
    if (!open) return

    active.value = props.initialPane ?? "general"
    await nextTick()
    resetScroll()
  },
)

watch(
  () => props.initialPane,
  (pane) => {
    if (props.open && pane) active.value = pane
  },
)

const body = useTemplateRef("body")

watch(active, async () => {
  await nextTick()
  resetScroll()
  fadeSwap(body.value)
})
</script>

<style>
.settings-dialog {
  display: flex;
  width: min(88vw, var(--dialog-width-lg));
  max-width: min(88vw, var(--dialog-width-lg));
  height: clamp(var(--dialog-height-lg-min), 85svh, var(--dialog-height-lg));
  gap: 0;
  border-radius: var(--radius-dialog);
  overflow: hidden;
}

.settings-dialog .settings-shell {
  display: flex;
  width: 100%;
  min-height: 0;
}

.settings-dialog .settings-nav {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-2xs);
  width: 15rem;
  padding: var(--space-xs);
  border-inline-end: var(--border-width) solid var(--border-subtle);
  background: var(--sidebar);
  user-select: none;
}

.settings-dialog .nav-item {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
  height: 2rem;
  padding-inline: var(--space-xs);
  border-radius: var(--radius-control);
  color: var(--fg-secondary);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
  line-height: var(--text-body--line-height);
  text-align: start;
  transition:
    background-color var(--duration-fast) var(--ease-out),
    color var(--duration-fast) var(--ease-out);
}

.settings-dialog .nav-dot {
  inline-size: var(--space-xs);
  block-size: var(--space-xs);
  margin-inline-start: auto;
  border-radius: var(--radius-pill);
  corner-shape: round;
  background: var(--accent-solid);
}

.settings-dialog .nav-item:hover {
  background: var(--bg-hover);
  color: var(--fg);
}

.settings-dialog .nav-item.on {
  background: var(--bg-selected);
  color: var(--fg);
}

.settings-dialog .settings-search {
  box-shadow: var(--control-shadow);
}

.settings-dialog .settings-search ::placeholder {
  color: var(--fg-secondary);
}

.settings-dialog .search-clear {
  inline-size: 20px;
  block-size: 20px;
}

.settings-dialog .settings-search-empty {
  margin: 0;
  padding: var(--space-lg) var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  line-height: var(--text-meta--line-height);
  text-align: center;
}

.settings-dialog .search-result {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: var(--space-xs);
  border: 0;
  border-radius: var(--radius-control);
  background: transparent;
  text-align: start;
  cursor: default;
}

.settings-dialog .search-result[data-highlighted] {
  background: var(--bg-selected);
}

.settings-dialog .result-title {
  overflow: hidden;
  color: var(--fg);
  font-size: var(--text-body);
  font-weight: var(--font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-dialog .result-section {
  overflow: hidden;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-dialog .is-settings-flash {
  border-radius: var(--radius-card);
  animation: flash-ring calc(var(--duration-slower) * 3) var(--ease-out);
}

.settings-dialog .settings-right {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--bg);
}

.settings-dialog .settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: var(--space-xs);
  height: 3rem;
  padding-inline: calc(var(--space-md) + var(--space-2xs)) var(--space-xs);
  border-block-end: var(--border-width) solid var(--border-subtle);
}

.settings-dialog .settings-crumbs {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--fg-secondary);
  font-size: var(--text-body);
}

.settings-dialog .crumb {
  overflow: hidden;
  color: inherit;
  font-size: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-dialog button.crumb:hover {
  color: var(--fg);
}

.settings-dialog .crumb[aria-current="page"] {
  color: var(--fg);
}

.settings-dialog .crumb-sep {
  color: var(--fg-muted);
  user-select: none;
}

.settings-dialog .settings-scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  scrollbar-color: transparent transparent;
}

.settings-dialog .settings-scroll:hover,
.settings-dialog .settings-scroll:focus-within {
  scrollbar-color: var(--scrollbar-color) transparent;
}

.settings-dialog .settings-scroll.is-fixed-pane {
  overflow: hidden;
  scrollbar-gutter: auto;
}

.settings-dialog .settings-scroll-content {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  padding: var(--space-lg) var(--space-lg) calc(var(--space-2xl) + var(--space-md));
}

.settings-dialog .settings-scroll.is-fixed-pane .settings-scroll-content {
  flex: 1;
  min-height: 0;
  padding-bottom: var(--space-md);
}

.settings-dialog .settings-body {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
  max-width: 56rem;
  margin-inline: auto;
}

.settings-dialog .settings-scroll.is-fixed-pane .settings-body {
  flex: 1;
  min-height: 0;
}

@media (max-width: 720px) {
  .settings-dialog .settings-search {
    display: none;
  }

  .settings-dialog .settings-nav {
    align-items: center;
    width: 2.75rem;
    padding-inline: var(--space-2xs);
  }

  .settings-dialog .nav-label {
    display: none;
  }

  .settings-dialog .nav-item {
    justify-content: center;
    padding-inline: 0;
  }
}

@media (max-width: 639px) {
  .settings-dialog {
    width: 100%;
    max-width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-dialog .nav-item,
  .settings-dialog .settings-close {
    transition: none;
  }
}
</style>
