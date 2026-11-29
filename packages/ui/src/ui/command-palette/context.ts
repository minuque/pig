import type { InjectionKey, Ref } from "vue"
import type { createCommandController } from "@ui-sdk/vue/command"

export interface CommandPaletteContext {
  query: Ref<string>
  controller: ReturnType<typeof createCommandController>
}

export const commandPaletteKey: InjectionKey<CommandPaletteContext> = Symbol("command-palette")
