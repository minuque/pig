import { ref } from "vue"
import { getPiSettings, patchPiSettings } from "@client/agent-config.js"
import type { PiSettingsView } from "@/types/common-type.js"
import { readPref, writePref } from "@utils/storage.js"

const HIDE_THINKING_KEY = "pig.hideThinkingBlock"

export const hideThinkingBlock = ref(readPref(HIDE_THINKING_KEY) === "1")

export function syncPiSettingsDisplay(settings: Pick<PiSettingsView, "hideThinkingBlock">): void {
  hideThinkingBlock.value = settings.hideThinkingBlock
  writePref(HIDE_THINKING_KEY, settings.hideThinkingBlock ? "1" : "0")
}

export async function hydratePiDisplaySettings(): Promise<void> {
  try {
    syncPiSettingsDisplay(await getPiSettings())
  } catch {}
}

export async function updateHideThinkingBlock(hide: boolean | null): Promise<boolean> {
  const prev = hideThinkingBlock.value
  const next = hide ?? false
  hideThinkingBlock.value = next
  writePref(HIDE_THINKING_KEY, next ? "1" : "0")

  try {
    syncPiSettingsDisplay(await patchPiSettings({ hideThinkingBlock: hide }))
    return true
  } catch {
    hideThinkingBlock.value = prev
    writePref(HIDE_THINKING_KEY, prev ? "1" : "0")
    return false
  }
}
