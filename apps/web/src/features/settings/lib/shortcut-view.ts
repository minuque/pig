import { formatShortcut } from "@ui-sdk/vue/shortcuts"
import type { SettingsSearchEntry } from "@features/settings/lib/settings-search.js"
import {
  SHORTCUT_GROUPS,
  SHORTCUTS,
  type ShortcutGroup,
  type ShortcutId,
} from "@utils/shortcuts.js"

type Translate = (key: string) => string

export interface ShortcutRow {
  id: ShortcutId
  keys: readonly string[]
  range: boolean
}

export function shortcutAnchor(id: ShortcutId): string {
  return `setting-shortcut-${id}`
}

function rowOf(id: ShortcutId): ShortcutRow {
  const entry: { keys: readonly string[]; range?: boolean } = SHORTCUTS[id]
  return { id, keys: entry.keys, range: entry.range ?? false }
}

export function shortcutGroups(
  t: Translate,
  query: string,
): { id: ShortcutGroup; items: ShortcutRow[] }[] {
  const q = query.trim().toLowerCase()
  const ids = Object.keys(SHORTCUTS) as ShortcutId[]
  const matches = (row: ShortcutRow) =>
    !q ||
    t(`settings.shortcuts.items.${row.id}`).toLowerCase().includes(q) ||
    row.keys.some((key) => key.includes(q) || formatShortcut(key).toLowerCase().includes(q))

  return SHORTCUT_GROUPS.map((group) => ({
    id: group,
    items: ids
      .filter((id) => SHORTCUTS[id].group === group)
      .map(rowOf)
      .filter(matches),
  })).filter((group) => group.items.length)
}

export function shortcutSearchEntries(t: Translate): SettingsSearchEntry[] {
  return (Object.keys(SHORTCUTS) as ShortcutId[]).map((id) => ({
    id: shortcutAnchor(id),
    pane: "shortcuts",
    title: t(`settings.shortcuts.items.${id}`),
    section: t("settings.shortcuts.title"),
    keywords: SHORTCUTS[id].keys.join(" "),
  }))
}
