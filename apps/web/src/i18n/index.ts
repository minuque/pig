import { createI18n, useI18n as useVueI18n } from "vue-i18n"
import { zh, type Messages } from "@i18n/zh.js"

export type AppLocale = "zh-CN" | "en"

export const i18n = createI18n<[Messages], AppLocale, false>({
  legacy: false,
  locale: "zh-CN",
  fallbackLocale: "zh-CN",
  messages: { "zh-CN": zh } as Record<AppLocale, Messages>,
})

let wantedLocale: AppLocale = "zh-CN"
let enLoaded = false
let enLoad: Promise<void> | undefined

export function isLocaleReady(locale: AppLocale): boolean {
  return locale === "zh-CN" || enLoaded
}

export async function loadLocaleMessages(locale: AppLocale): Promise<void> {
  wantedLocale = locale

  if (locale === "zh-CN") {
    i18n.global.locale.value = "zh-CN"
    return
  }

  if (!enLoaded) {
    enLoad ??= import("@i18n/en.js")
      .then(({ en }) => {
        i18n.global.setLocaleMessage("en", en)
        enLoaded = true
      })
      .finally(() => {
        enLoad = undefined
      })
    await enLoad
  }

  if (wantedLocale === locale) i18n.global.locale.value = locale
}

export const t = i18n.global.t as {
  (key: string, plural: number, options?: Record<string, unknown>): string
  (key: string, args?: Record<string, unknown>): string
}

export { useVueI18n as useI18n }
