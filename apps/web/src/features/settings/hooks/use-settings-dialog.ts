import { ref, type InjectionKey, type Ref } from "vue"

export type SettingsPane =
  | "general"
  | "appearance"
  | "workspaces"
  | "shortcuts"
  | "notifications"
  | "models"
  | "mcp"
  | "skills"
  | "prompts"
  | "extensions"
  | "archive"
  | "about"

export interface SettingsCrumb {
  label: string
  action?: (() => void) | undefined
}

export interface SettingsRevealTarget {
  id: string
  advanced?: boolean | undefined
  seq: number
}

export const SETTINGS_TRAIL: InjectionKey<Ref<SettingsCrumb[]>> = Symbol("settings-trail")
export const SETTINGS_REVEAL: InjectionKey<Ref<SettingsRevealTarget | undefined>> =
  Symbol("settings-reveal")
const settingsOpen = ref(false)
const settingsPane = ref<SettingsPane>("general")

export function useSettingsDialog() {
  function openSettings(pane: SettingsPane = "general") {
    settingsPane.value = pane
    settingsOpen.value = true
  }

  function closeSettings() {
    settingsOpen.value = false
    settingsPane.value = "general"
  }

  return { settingsOpen, settingsPane, openSettings, closeSettings }
}
