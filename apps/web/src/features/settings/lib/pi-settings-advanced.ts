import {
  formatTimeoutInput,
  parseNonNegativeInt,
  parseTimeoutInput,
  PI_SETTINGS_DEFAULTS as DEFAULTS,
} from "@features/settings/lib/pi-settings-view.js"
import type { PiSettingsPatch, PiSettingsView, PiTimeoutSetting } from "@/types/common-type.js"

export type AdvancedDraftKey =
  | "compactionReserve"
  | "compactionKeep"
  | "retryMax"
  | "retryBaseDelay"
  | "retryMaxDelay"
  | "httpIdleTimeout"
  | "wsConnectTimeout"
  | "providerTimeout"
  | "providerMaxRetries"
  | "providerMaxDelay"
  | "shellPath"
  | "shellPrefix"
  | "codemodeBudget"
  | "budgetMinimal"
  | "budgetLow"
  | "budgetMedium"
  | "budgetHigh"
  | "defaultToolsCustom"

export type BudgetKey = "minimal" | "low" | "medium" | "high"

export interface AdvancedFieldSpec {
  id: string
  key: AdvancedDraftKey
  title: string
  hint: string
  kind: "int" | "optional-int" | "timeout" | "text"
  trimText?: boolean
  placeholder?: string
  isDefault: () => boolean
  currentText: () => string
  patchOf: (value: number | PiTimeoutSetting | string | null) => PiSettingsPatch
  resetPatch: () => PiSettingsPatch
}

export function createEmptyDrafts(): Record<AdvancedDraftKey, string> {
  return {
    compactionReserve: "",
    compactionKeep: "",
    retryMax: "",
    retryBaseDelay: "",
    retryMaxDelay: "",
    httpIdleTimeout: "",
    wsConnectTimeout: "",
    providerTimeout: "",
    providerMaxRetries: "",
    providerMaxDelay: "",
    shellPath: "",
    shellPrefix: "",
    codemodeBudget: "",
    budgetMinimal: "",
    budgetLow: "",
    budgetMedium: "",
    budgetHigh: "",
    defaultToolsCustom: "",
  }
}

export function syncAdvancedDrafts(
  drafts: Record<AdvancedDraftKey, string>,
  next: PiSettingsView,
): void {
  drafts.compactionReserve = String(next.compaction.reserveTokens)
  drafts.compactionKeep = String(next.compaction.keepRecentTokens)
  drafts.retryMax = String(next.retry.maxRetries)
  drafts.retryBaseDelay = String(next.retry.baseDelayMs)
  drafts.retryMaxDelay = String(next.retry.maxAgentDelayMs)
  drafts.httpIdleTimeout = formatTimeoutInput(next.httpIdleTimeoutMs)
  drafts.wsConnectTimeout = formatTimeoutInput(next.websocketConnectTimeoutMs)
  drafts.providerTimeout =
    next.retry.provider.timeoutMs === null ? "" : String(next.retry.provider.timeoutMs)
  drafts.providerMaxRetries =
    next.retry.provider.maxRetries === null ? "" : String(next.retry.provider.maxRetries)
  drafts.providerMaxDelay = String(next.retry.provider.maxRetryDelayMs)
  drafts.shellPath = next.shellPath
  drafts.shellPrefix = next.shellCommandPrefix
  drafts.codemodeBudget = String(next.codemode.inlineBudget)
  drafts.budgetMinimal =
    next.thinkingBudgets.minimal === null ? "" : String(next.thinkingBudgets.minimal)
  drafts.budgetLow = next.thinkingBudgets.low === null ? "" : String(next.thinkingBudgets.low)
  drafts.budgetMedium =
    next.thinkingBudgets.medium === null ? "" : String(next.thinkingBudgets.medium)
  drafts.budgetHigh = next.thinkingBudgets.high === null ? "" : String(next.thinkingBudgets.high)
  drafts.defaultToolsCustom = next.defaultTools ? next.defaultTools.join(", ") : ""
}

export function buildAdvancedFields(
  getSettings: () => PiSettingsView,
  t: (key: string) => string,
): {
  compaction: AdvancedFieldSpec[]
  retry: AdvancedFieldSpec[]
  shell: AdvancedFieldSpec[]
  codemodeBudget: AdvancedFieldSpec
} {
  return {
    compaction: [
      {
        id: "setting-compaction-reserve",
        key: "compactionReserve",
        title: t("settings.pi.compactionReserve"),
        hint: t("settings.pi.compactionReserveHint"),
        kind: "int",
        placeholder: String(DEFAULTS.compaction.reserveTokens),
        isDefault: () =>
          getSettings().compaction.reserveTokens === DEFAULTS.compaction.reserveTokens,
        currentText: () => String(getSettings().compaction.reserveTokens),
        patchOf: (value) => ({ compaction: { reserveTokens: value as number | null } }),
        resetPatch: () => ({ compaction: { reserveTokens: null } }),
      },
      {
        id: "setting-compaction-keep",
        key: "compactionKeep",
        title: t("settings.pi.compactionKeep"),
        hint: t("settings.pi.compactionKeepHint"),
        kind: "int",
        placeholder: String(DEFAULTS.compaction.keepRecentTokens),
        isDefault: () =>
          getSettings().compaction.keepRecentTokens === DEFAULTS.compaction.keepRecentTokens,
        currentText: () => String(getSettings().compaction.keepRecentTokens),
        patchOf: (value) => ({ compaction: { keepRecentTokens: value as number | null } }),
        resetPatch: () => ({ compaction: { keepRecentTokens: null } }),
      },
    ],
    retry: [
      {
        id: "setting-retry-max",
        key: "retryMax",
        title: t("settings.pi.retryMax"),
        hint: t("settings.pi.retryMaxHint"),
        kind: "int",
        placeholder: String(DEFAULTS.retry.maxRetries),
        isDefault: () => getSettings().retry.maxRetries === DEFAULTS.retry.maxRetries,
        currentText: () => String(getSettings().retry.maxRetries),
        patchOf: (value) => ({ retry: { maxRetries: value as number | null } }),
        resetPatch: () => ({ retry: { maxRetries: null } }),
      },
      {
        id: "setting-retry-base-delay",
        key: "retryBaseDelay",
        title: t("settings.pi.retryBaseDelay"),
        hint: t("settings.pi.retryBaseDelayHint"),
        kind: "int",
        placeholder: String(DEFAULTS.retry.baseDelayMs),
        isDefault: () => getSettings().retry.baseDelayMs === DEFAULTS.retry.baseDelayMs,
        currentText: () => String(getSettings().retry.baseDelayMs),
        patchOf: (value) => ({ retry: { baseDelayMs: value as number | null } }),
        resetPatch: () => ({ retry: { baseDelayMs: null } }),
      },
      {
        id: "setting-retry-max-delay",
        key: "retryMaxDelay",
        title: t("settings.pi.retryMaxDelay"),
        hint: t("settings.pi.retryMaxDelayHint"),
        kind: "int",
        placeholder: String(DEFAULTS.retry.maxAgentDelayMs),
        isDefault: () => getSettings().retry.maxAgentDelayMs === DEFAULTS.retry.maxAgentDelayMs,
        currentText: () => String(getSettings().retry.maxAgentDelayMs),
        patchOf: (value) => ({ retry: { maxAgentDelayMs: value as number | null } }),
        resetPatch: () => ({ retry: { maxAgentDelayMs: null } }),
      },
      {
        id: "setting-http-idle-timeout",
        key: "httpIdleTimeout",
        title: t("settings.pi.httpIdleTimeout"),
        hint: t("settings.pi.httpIdleTimeoutHint"),
        kind: "timeout",
        placeholder: String(DEFAULTS.httpIdleTimeoutMs),
        isDefault: () => getSettings().httpIdleTimeoutMs === DEFAULTS.httpIdleTimeoutMs,
        currentText: () => formatTimeoutInput(getSettings().httpIdleTimeoutMs),
        patchOf: (value) => ({ httpIdleTimeoutMs: value as PiTimeoutSetting | null }),
        resetPatch: () => ({ httpIdleTimeoutMs: null }),
      },
      {
        id: "setting-ws-connect-timeout",
        key: "wsConnectTimeout",
        title: t("settings.pi.wsConnectTimeout"),
        hint: t("settings.pi.wsConnectTimeoutHint"),
        kind: "timeout",
        placeholder: String(DEFAULTS.websocketConnectTimeoutMs),
        isDefault: () =>
          getSettings().websocketConnectTimeoutMs === DEFAULTS.websocketConnectTimeoutMs,
        currentText: () => formatTimeoutInput(getSettings().websocketConnectTimeoutMs),
        patchOf: (value) => ({ websocketConnectTimeoutMs: value as PiTimeoutSetting | null }),
        resetPatch: () => ({ websocketConnectTimeoutMs: null }),
      },
      {
        id: "setting-provider-timeout",
        key: "providerTimeout",
        title: t("settings.pi.providerTimeout"),
        hint: t("settings.pi.providerTimeoutHint"),
        kind: "optional-int",
        placeholder: formatTimeoutInput(getSettings().httpIdleTimeoutMs),
        isDefault: () => getSettings().retry.provider.timeoutMs === null,
        currentText: () =>
          getSettings().retry.provider.timeoutMs === null
            ? ""
            : String(getSettings().retry.provider.timeoutMs),
        patchOf: (value) => ({ retry: { provider: { timeoutMs: value as number | null } } }),
        resetPatch: () => ({ retry: { provider: { timeoutMs: null } } }),
      },
      {
        id: "setting-provider-max-retries",
        key: "providerMaxRetries",
        title: t("settings.pi.providerMaxRetries"),
        hint: t("settings.pi.providerMaxRetriesHint"),
        kind: "optional-int",
        placeholder: "0",
        isDefault: () => getSettings().retry.provider.maxRetries === null,
        currentText: () =>
          getSettings().retry.provider.maxRetries === null
            ? ""
            : String(getSettings().retry.provider.maxRetries),
        patchOf: (value) => ({ retry: { provider: { maxRetries: value as number | null } } }),
        resetPatch: () => ({ retry: { provider: { maxRetries: null } } }),
      },
      {
        id: "setting-provider-max-delay",
        key: "providerMaxDelay",
        title: t("settings.pi.providerMaxDelay"),
        hint: t("settings.pi.providerMaxDelayHint"),
        kind: "int",
        placeholder: String(DEFAULTS.retry.provider.maxRetryDelayMs),
        isDefault: () =>
          getSettings().retry.provider.maxRetryDelayMs === DEFAULTS.retry.provider.maxRetryDelayMs,
        currentText: () => String(getSettings().retry.provider.maxRetryDelayMs),
        patchOf: (value) => ({ retry: { provider: { maxRetryDelayMs: value as number | null } } }),
        resetPatch: () => ({ retry: { provider: { maxRetryDelayMs: null } } }),
      },
    ],
    shell: [
      {
        id: "setting-shell-path",
        key: "shellPath",
        title: t("settings.pi.shellPath"),
        hint: t("settings.pi.shellPathHint"),
        kind: "text",
        trimText: true,
        placeholder: getSettings().defaultShellPath || t("settings.pi.systemDefaultPlaceholder"),
        isDefault: () => getSettings().shellPath === "",
        currentText: () => getSettings().shellPath,
        patchOf: (value) => ({ shellPath: value as string | null }),
        resetPatch: () => ({ shellPath: null }),
      },
      {
        id: "setting-shell-prefix",
        key: "shellPrefix",
        title: t("settings.pi.shellPrefix"),
        hint: t("settings.pi.shellPrefixHint"),
        kind: "text",
        trimText: false,
        placeholder: t("settings.pi.nonePlaceholder"),
        isDefault: () => getSettings().shellCommandPrefix === "",
        currentText: () => getSettings().shellCommandPrefix,
        patchOf: (value) => ({ shellCommandPrefix: value as string | null }),
        resetPatch: () => ({ shellCommandPrefix: null }),
      },
    ],
    codemodeBudget: {
      id: "setting-codemode-budget",
      key: "codemodeBudget",
      title: t("settings.pi.codemodeBudget"),
      hint: t("settings.pi.codemodeBudgetHint"),
      kind: "int",
      placeholder: String(DEFAULTS.codemode.inlineBudget),
      isDefault: () => getSettings().codemode.inlineBudget === DEFAULTS.codemode.inlineBudget,
      currentText: () => String(getSettings().codemode.inlineBudget),
      patchOf: (value) => ({ codemode: { inlineBudget: value as number | null } }),
      resetPatch: () => ({ codemode: { inlineBudget: null } }),
    },
  }
}

export function resolveFieldCommit(
  field: AdvancedFieldSpec,
  raw: string,
  t: (key: string) => string,
): { ok: false; error: string } | { ok: true; normalized?: string; patch?: PiSettingsPatch } {
  if (field.kind === "text") {
    const normalized = raw.trim() ? (field.trimText ? raw.trim() : raw) : ""

    if (normalized === field.currentText()) return { ok: true, normalized }
    return { ok: true, patch: normalized ? field.patchOf(normalized) : field.resetPatch() }
  }

  if (field.kind === "timeout") {
    const parsed = parseTimeoutInput(raw)

    if (!parsed.ok) return { ok: false, error: t("settings.pi.invalidTimeout") }

    if (parsed.value === null) {
      return field.isDefault()
        ? { ok: true, normalized: field.currentText() }
        : { ok: true, patch: field.resetPatch() }
    }

    const formatted = formatTimeoutInput(parsed.value)

    if (formatted === field.currentText()) return { ok: true, normalized: formatted }
    return { ok: true, patch: field.patchOf(parsed.value) }
  }

  const parsed = parseNonNegativeInt(raw)

  if (!parsed.ok) return { ok: false, error: t("settings.pi.invalidInt") }

  if (parsed.value === null) {
    return field.isDefault()
      ? { ok: true, normalized: field.currentText() }
      : { ok: true, patch: field.resetPatch() }
  }

  const nextText = String(parsed.value)

  if (nextText === field.currentText()) return { ok: true, normalized: nextText }
  return { ok: true, patch: field.patchOf(parsed.value) }
}
