import { useIntervalFn } from "@vueuse/core"
import { computed, ref, shallowRef, watch } from "vue"
import { errorMessage } from "@client/http.js"
import { sessionArchives } from "@client/session-archives.js"
import { downloadSessionExport } from "@client/session-export.js"
import { toastStatus } from "@pig/ui/toast"
import {
  buildArchiveRows,
  collectProjectOptions,
  countArchiveTabs,
  countQuickRules,
  filterArchiveRows,
  idsMatchingQuickRule,
  type ArchiveController,
  type ArchiveQuickRule,
  type ArchiveSessionRow,
  type ArchiveTab,
} from "@features/settings/lib/archive-view.js"
import { useI18n } from "@i18n/index.js"

export const ALL_PROJECTS = "__all__"

export type ArchiveExportFormat = "html" | "jsonl"

export interface QuickRuleChip {
  readonly rule: ArchiveQuickRule
  readonly label: string
  readonly active: boolean
}

export function useArchivePane(controller: () => ArchiveController) {
  const { t } = useI18n()
  const tab = ref<ArchiveTab>("inbox")
  const projectFilter = ref<string>(ALL_PROJECTS)
  const query = ref("")
  const selectedIds = ref(new Set<string>())
  const now = shallowRef(Date.now())
  const staleNow = shallowRef(Date.now())
  const pendingDelete = ref<ArchiveSessionRow[]>([])
  const deleteDialogOpen = ref(false)
  const inspectedId = ref<string | null>(null)
  const exportingFormat = ref<ArchiveExportFormat | null>(null)

  useIntervalFn(() => {
    now.value = Date.now()
  }, 30_000)

  useIntervalFn(() => {
    staleNow.value = Date.now()
  }, 300_000)

  const tabCounts = computed(() =>
    countArchiveTabs(controller().allSessions.value, sessionArchives.value),
  )
  const inboxCount = computed(() => tabCounts.value.inbox)
  const archivedCount = computed(() => tabCounts.value.archived)
  const activeRows = computed(() => {
    const active = controller()
    return buildArchiveRows({
      sessions: active.allSessions.value,
      archives: sessionArchives.value,
      settledIds: active.settledIds.value,
      runningIds: active.runningIds.value,
      cardFootById: active.cardFootById.value,
      tab: tab.value,
      untitledLabel: t("session.untitled"),
      now: staleNow.value,
    })
  })
  const projectOptions = computed(() => {
    const active = controller()
    return collectProjectOptions(active.allSessions.value, active.projectByCwd.value)
  })
  const filteredRows = computed(() =>
    filterArchiveRows(
      activeRows.value,
      projectFilter.value === ALL_PROJECTS ? "" : projectFilter.value,
      query.value,
    ),
  )
  const projectByCwd = computed(() => controller().projectByCwd.value)
  const inspectedRow = computed(
    () => activeRows.value.find((row) => row.id === inspectedId.value) ?? null,
  )
  const selectableVisibleIds = computed(() =>
    filteredRows.value.filter((row) => !row.running).map((row) => row.id),
  )

  watch(selectableVisibleIds, (visible) => {
    const allowed = new Set(visible)
    let changed = false
    const next = new Set<string>()

    for (const id of selectedIds.value) {
      if (allowed.has(id)) next.add(id)
      else changed = true
    }

    if (changed) selectedIds.value = next
  })

  watch(projectOptions, (options) => {
    if (
      projectFilter.value !== ALL_PROJECTS &&
      !options.some((option) => option.cwd === projectFilter.value)
    ) {
      projectFilter.value = ALL_PROJECTS
    }
  })

  const selectedCount = computed(() => selectedIds.value.size)
  const masterCheckState = computed<boolean | "indeterminate">(() => {
    const total = selectableVisibleIds.value.length

    if (total === 0) return false
    let checked = 0

    for (const id of selectableVisibleIds.value) {
      if (selectedIds.value.has(id)) checked += 1
    }

    if (checked === 0) return false
    return checked === total ? true : "indeterminate"
  })
  const quickRuleCounts = computed(() => countQuickRules(filteredRows.value))

  function isRuleSelected(rule: ArchiveQuickRule): boolean {
    const ids = idsMatchingQuickRule(filteredRows.value, rule)
    return ids.length > 0 && ids.every((id) => selectedIds.value.has(id))
  }

  const visibleQuickRules = computed<QuickRuleChip[]>(() => {
    const specs: Array<{ rule: ArchiveQuickRule; key: string }> = [
      { rule: "stale", key: "settings.archive.pickStale" },
      { rule: "settled", key: "settings.archive.pickSettled" },
      { rule: "error", key: "settings.archive.pickError" },
    ]
    const counts = quickRuleCounts.value
    const chips: QuickRuleChip[] = []

    for (const { rule, key } of specs) {
      const count = counts[rule]

      if (count > 0) {
        chips.push({ rule, label: t(key, { count }), active: isRuleSelected(rule) })
      }
    }

    return chips
  })
  const emptyState = computed(() => {
    const text = query.value.trim()
    const inbox = tab.value === "inbox"

    if (text) {
      return {
        title: t("settings.archive.emptyQuery", { query: text }),
        description: t("settings.archive.emptyQueryBody"),
        filtered: true,
      }
    }

    if (projectFilter.value !== ALL_PROJECTS) {
      return {
        title: inbox
          ? t("settings.archive.emptyProjectInbox")
          : t("settings.archive.emptyProjectArchived"),
        description: undefined,
        filtered: true,
      }
    }

    return inbox
      ? {
          title: t("settings.archive.emptyInboxTitle"),
          description: t("settings.archive.emptyInboxBody"),
          filtered: false,
        }
      : {
          title: t("settings.archive.emptyArchivedTitle"),
          description: t("settings.archive.emptyArchivedBody"),
          filtered: false,
        }
  })

  function clearFilters() {
    projectFilter.value = ALL_PROJECTS
    query.value = ""
  }
  const deleteDialogTitle = computed(() =>
    pendingDelete.value.length > 1
      ? t("settings.archive.deleteConfirmBatchTitle", { count: pendingDelete.value.length })
      : t("session.deleteTitle"),
  )
  const deleteDialogDescription = computed(() =>
    pendingDelete.value.length > 1
      ? t("settings.archive.deleteConfirmBatchDescription")
      : t("session.deleteBody", { title: pendingDelete.value[0]?.title ?? "" }),
  )

  function setTab(next: ArchiveTab): void {
    tab.value = next
    selectedIds.value = new Set()
    inspectedId.value = null
  }

  function inspectRow(id: string): void {
    inspectedId.value = id
  }

  function closeInspect(): void {
    inspectedId.value = null
  }

  function openSession(id: string): void {
    controller().openSession(id)
  }

  async function exportSession(id: string, format: ArchiveExportFormat): Promise<void> {
    exportingFormat.value = format

    try {
      await downloadSessionExport(id, format)
      toastStatus(t("settings.archive.exportDone"), { tone: "success" })
    } catch (error) {
      toastStatus(`${t("settings.archive.exportFailed")} · ${errorMessage(error)}`, {
        tone: "error",
      })
    } finally {
      exportingFormat.value = null
    }
  }

  function clearSelection(): void {
    selectedIds.value = new Set()
  }

  function toggleSelectAll(): void {
    if (masterCheckState.value === true) clearSelection()
    else selectedIds.value = new Set(selectableVisibleIds.value)
  }

  function toggleSelectOne(id: string): void {
    const next = new Set(selectedIds.value)

    if (next.has(id)) next.delete(id)
    else next.add(id)
    selectedIds.value = next
  }

  function toggleQuickRule(rule: ArchiveQuickRule): void {
    const ids = idsMatchingQuickRule(filteredRows.value, rule)
    const next = new Set(selectedIds.value)
    const active = isRuleSelected(rule)

    for (const id of ids) {
      if (active) next.delete(id)
      else next.add(id)
    }

    selectedIds.value = next
  }

  function removeFromSelection(ids: readonly string[]): void {
    const next = new Set(selectedIds.value)

    for (const id of ids) next.delete(id)
    selectedIds.value = next
  }

  async function archiveIds(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return
    removeFromSelection(ids)

    if (inspectedId.value && ids.includes(inspectedId.value)) inspectedId.value = null
    await controller().archiveSessions(ids)
  }

  async function unarchiveIds(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return
    removeFromSelection(ids)

    if (inspectedId.value && ids.includes(inspectedId.value)) inspectedId.value = null
    await controller().unarchiveSessions(ids)
  }

  function runBatchPrimary(): void {
    const ids = [...selectedIds.value]

    if (tab.value === "inbox") void archiveIds(ids)
    else void unarchiveIds(ids)
  }

  function requestDeleteOne(row: ArchiveSessionRow): void {
    if (row.running) return
    pendingDelete.value = [row]
    deleteDialogOpen.value = true
  }

  function requestDeleteBatch(): void {
    const selected = filteredRows.value.filter(
      (row) => !row.running && selectedIds.value.has(row.id),
    )

    if (selected.length === 0) return
    pendingDelete.value = selected
    deleteDialogOpen.value = true
  }

  async function confirmDelete(): Promise<void> {
    const ids = pendingDelete.value.map((row) => row.id)

    deleteDialogOpen.value = false
    pendingDelete.value = []
    removeFromSelection(ids)

    if (inspectedId.value && ids.includes(inspectedId.value)) inspectedId.value = null
    await controller().deleteSessions(ids)
  }

  return {
    tab,
    projectFilter,
    query,
    now,
    selectedIds,
    inboxCount,
    archivedCount,
    filteredRows,
    projectByCwd,
    inspectedRow,
    exportingFormat,
    projectOptions,
    selectableVisibleIds,
    selectedCount,
    masterCheckState,
    visibleQuickRules,
    emptyState,
    clearFilters,
    deleteDialogOpen,
    deleteDialogTitle,
    deleteDialogDescription,
    setTab,
    clearSelection,
    toggleSelectAll,
    toggleSelectOne,
    toggleQuickRule,
    archiveIds,
    unarchiveIds,
    runBatchPrimary,
    requestDeleteOne,
    requestDeleteBatch,
    confirmDelete,
    inspectRow,
    closeInspect,
    openSession,
    exportSession,
  }
}
