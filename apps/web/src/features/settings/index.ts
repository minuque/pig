export {
  useGeneralPrefs,
  notifySystem,
  notifyTurnDone,
  type SystemNotificationOptions,
} from "@features/settings/hooks/use-general-prefs.js"

export type { ChatWidth, UiLocale } from "@features/settings/hooks/use-general-prefs.js"

export { useAppearancePrefs } from "@features/settings/hooks/use-appearance-prefs.js"

export { CODE_SIZES, CONTRAST_RANGE } from "@features/settings/hooks/use-appearance-prefs.js"

export type { ArchiveController, ArchiveProjectView } from "@features/settings/lib/archive-view.js"

export {
  buildWorkspaceRows,
  type WorkspacesController,
} from "@features/settings/lib/workspaces-view.js"

export { markStartupDone, useAppUpdate } from "@features/settings/hooks/use-app-update.js"

export { useSettingsDialog } from "@features/settings/hooks/use-settings-dialog.js"
