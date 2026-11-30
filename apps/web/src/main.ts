import { createApp } from "vue"

import "@style/app.css"

import App from "./App.vue"
import { userPreferences } from "@client/preferences.js"
import router from "@router/index.js"
import { useAppearancePrefs } from "@features/settings/hooks/use-appearance-prefs.js"
import { useGeneralPrefs } from "@features/settings/hooks/use-general-prefs.js"
import { useColorScheme } from "@features/theme/index.js"
import { i18n, loadLocaleMessages } from "@i18n/index.js"

useColorScheme()

useGeneralPrefs()

useAppearancePrefs()

function mount() {
  const app = createApp(App)

  app.use(router)

  app.use(i18n)

  app.mount("#app")
}

if (userPreferences.value.locale === "zh-CN") {
  mount()
} else {
  void loadLocaleMessages(userPreferences.value.locale)
    .catch(() => undefined)
    .finally(mount)
}
