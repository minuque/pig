import { ref, watch, type Ref } from "vue"
import type { PromptScopeView, PromptTemplateView } from "@pig/protocol"

import {
  createPrompt,
  deletePrompt,
  getPromptScope,
  patchPromptConfig,
  readPrompt,
  setPromptEnabled,
  writePrompt,
} from "@client/agent-config.js"
import { errorMessage } from "@client/http.js"
import { t } from "@i18n/index.js"
import { toastStatus } from "@pig/ui/toast"

export function usePrompts(scope: Ref<string>) {
  const view = ref<PromptScopeView>()
  const error = ref<string>()

  async function refresh(options?: { preserveError?: boolean }) {
    if (!options?.preserveError) error.value = undefined

    try {
      const current = scope.value
      const next = await getPromptScope(current)

      if (current === scope.value) view.value = next
    } catch (cause) {
      error.value = errorMessage(cause)
    }
  }

  async function mutate(
    task: () => Promise<unknown>,
    options: { saved?: () => boolean; messageKey?: string } = {},
  ): Promise<void> {
    error.value = undefined
    const saved = options.saved ?? (() => true)
    let failed = false

    try {
      await task()

      if (saved())
        toastStatus(t(options.messageKey ?? "settings.prompts.saved"), { tone: "success" })
    } catch (cause) {
      failed = true
      error.value = errorMessage(cause)
      throw cause
    } finally {
      await refresh({ preserveError: failed })
    }
  }

  function setEnabled(prompt: PromptTemplateView, enabled: boolean) {
    return mutate(() => setPromptEnabled(scope.value, prompt.filePath, enabled)).catch(
      () => undefined,
    )
  }

  async function create(name: string, description: string, argumentHint = "") {
    const result = await createPrompt(scope.value, name, description, argumentHint)

    if ("error" in result) return { error: result.error }
    await refresh()
    return { filePath: result.filePath }
  }

  function read(path: string) {
    return readPrompt(scope.value, path)
  }

  async function write(path: string, raw: string): Promise<string | undefined> {
    let invalid: string | undefined

    await mutate(
      async () => {
        const result = await writePrompt(scope.value, path, raw)

        if (!result.ok) invalid = result.error
      },
      { saved: () => !invalid },
    )
    return invalid
  }

  function remove(path: string) {
    return mutate(() => deletePrompt(scope.value, path), {
      messageKey: "settings.prompts.deleted",
    })
  }

  function updateConfig(patch: { customDirs?: string[] }) {
    return mutate(() => patchPromptConfig({ scope: scope.value, ...patch }), {
      messageKey: "settings.prompts.configSaved",
    }).catch(() => undefined)
  }

  watch(scope, () => void refresh(), { immediate: true })
  return { view, error, refresh, setEnabled, create, read, write, remove, updateConfig }
}

export type PromptsState = ReturnType<typeof usePrompts>
