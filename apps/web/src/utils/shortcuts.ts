export type ShortcutGroup = "general" | "views" | "composer" | "format"

export interface ShortcutEntry {
  readonly group: ShortcutGroup
  readonly keys: readonly [string, ...string[]]
  readonly range?: boolean
}

export const SHORTCUTS = {
  searchSessions: { group: "general", keys: ["mod+k"] },
  newSession: { group: "general", keys: ["mod+n"] },
  newSessionHere: { group: "general", keys: ["mod+shift+n"] },
  toggleSidebar: { group: "general", keys: ["mod+b"] },
  viewByIndex: { group: "views", keys: ["mod+1", "mod+9"], range: true },
  previousView: { group: "views", keys: ["ctrl+pageup", "ctrl+arrowleft"] },
  nextView: { group: "views", keys: ["ctrl+pagedown", "ctrl+arrowright"] },
  send: { group: "composer", keys: ["enter"] },
  newline: { group: "composer", keys: ["shift+enter"] },
  steer: { group: "composer", keys: ["mod+enter"] },
  stop: { group: "composer", keys: ["escape"] },
  history: { group: "composer", keys: ["arrowup", "arrowdown"] },
  bold: { group: "format", keys: ["mod+b"] },
  italic: { group: "format", keys: ["mod+i"] },
  strike: { group: "format", keys: ["mod+shift+s"] },
  inlineCode: { group: "format", keys: ["mod+e"] },
} as const satisfies Record<string, ShortcutEntry>

export type ShortcutId = keyof typeof SHORTCUTS

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = ["general", "views", "composer", "format"]
