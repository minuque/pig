<template>
  <section class="provider-detail">
    <header class="detail-head">
      <span class="detail-mark">
        <VendorMark :vendor="provider.id" :name="provider.name" :size="26" />
      </span>

      <div class="detail-copy">
        <h2 class="provider-detail-title">{{ provider.name }}</h2>

        <div class="detail-sub">
          <span class="detail-id">{{ provider.id }}</span>

          <Badge size="s" variant="soft" :color="badgeColor" class="provider-badge">
            {{ t(`settings.models.status.${badge}`) }}
          </Badge>
        </div>
      </div>
    </header>

    <section class="detail-sec">
      <h3 class="sec-title">
        {{ t("settings.models.connection") }}
        <SettingTip :text="t('settings.models.authNoteTip')" />
      </h3>

      <CardList class="kvgroup">
        <CardRow class="kvrow">
          <template v-if="showStoredKey">
            <span class="kvlabel">{{ t("settings.models.apiKey") }}</span>
            <span class="kvvalue masked">{{ maskedKey }}</span>

            <Button
              v-if="canSwitch"
              type="button"
              size="s"
              variant="ghost"
              color="neutral"
              class="switch-link"
              @click="toggleMethod"
            >
              <component :is="method === 'apiKey' ? UserIcon : KeyRoundIcon" class="switch-icon" />
              {{
                method === "apiKey" ? t("settings.models.useOauth") : t("settings.models.useApiKey")
              }}
            </Button>

            <span class="rowicons">
              <IconButton
                type="button"
                class="icon-button"
                size="s"
                variant="ghost"
                :aria-label="t('settings.models.editKey')"
                @click="editing = true"
              >
                <PenIcon />
              </IconButton>

              <IconButton
                type="button"
                class="icon-button"
                size="s"
                variant="ghost"
                :aria-label="t('settings.models.copyKey')"
                @click="copyKey"
              >
                <CheckIcon v-if="copied" />
                <CopyIcon v-else />
              </IconButton>
            </span>
          </template>

          <template v-else-if="showKeyInput">
            <span class="kvlabel">{{ t("settings.models.apiKey") }}</span>

            <TextFieldRoot
              v-model="apiKey"
              size="m"
              class="kvinput"
              type="password"
              autocomplete="off"
              :placeholder="t('settings.models.apiKeyPlaceholder')"
              @keydown.enter="saveKey"
            />

            <Button
              v-if="canSwitch"
              type="button"
              size="s"
              variant="ghost"
              color="neutral"
              class="switch-link"
              @click="toggleMethod"
            >
              <component :is="method === 'apiKey' ? UserIcon : KeyRoundIcon" class="switch-icon" />
              {{
                method === "apiKey" ? t("settings.models.useOauth") : t("settings.models.useApiKey")
              }}
            </Button>
          </template>

          <template v-else-if="method === 'ambient' && provider.capabilities.ambient">
            <span class="kvlabel">{{ t("settings.models.sourceLabel") }}</span>
            <span class="kvvalue muted">{{ t("settings.models.source.environment") }}</span>
          </template>

          <template v-else>
            <span class="kvlabel">{{ t("settings.models.authMethod") }}</span>
            <span class="kvvalue">{{ methodLabel }}</span>

            <Button
              v-if="canSwitch"
              type="button"
              size="s"
              variant="ghost"
              color="neutral"
              class="switch-link"
              @click="toggleMethod"
            >
              <component :is="method === 'apiKey' ? UserIcon : KeyRoundIcon" class="switch-icon" />
              {{
                method === "apiKey" ? t("settings.models.useOauth") : t("settings.models.useApiKey")
              }}
            </Button>
          </template>
        </CardRow>
      </CardList>

      <Transition name="panel-reveal">
        <ProviderLoginPanel
          v-if="loginState.phase !== 'idle'"
          :state="loginState"
          :kind="loginKind"
          @answer="answerLogin"
          @cancel="resetLogin"
        />
      </Transition>

      <div class="actions">
        <p v-if="actionError" class="note error">{{ actionError }}</p>

        <span class="btnrow">
          <Button
            v-if="canLogout"
            size="s"
            variant="outline"
            color="danger"
            :disabled="loginState.phase === 'running'"
            @click="confirmLogout = true"
          >
            {{ t("settings.models.logout") }}
          </Button>

          <Button v-if="editing" size="s" variant="outline" @click="cancelEdit">
            {{ t("common.cancel") }}
          </Button>

          <Button v-if="editable" size="s" variant="outline" @click="emit('edit')">
            {{ t("settings.models.editProvider") }}
          </Button>

          <Button
            size="s"
            variant="outline"
            :loading="testing"
            :disabled="!canTest"
            @click="runTest"
          >
            {{ t("settings.models.testConnection") }}
          </Button>

          <Button
            v-if="showKeyInput"
            size="s"
            :loading="connectingKey"
            :disabled="!apiKey.trim()"
            @click="saveKey"
          >
            {{ editing ? t("settings.models.saveKey") : t("settings.models.saveAndConnect") }}
          </Button>

          <Button
            v-else-if="method === 'oauth' && !provider.status.configured"
            size="s"
            :loading="loginStarting"
            :disabled="loginState.phase === 'running'"
            @click="startLogin('oauth')"
          >
            {{ t("settings.models.signIn") }}
          </Button>
        </span>
      </div>

      <p
        v-if="testing || testResult"
        class="test-result"
        :data-state="testResult && !testResult.ok ? 'error' : 'ok'"
      >
        {{ testResult?.text }}
      </p>
    </section>

    <section v-if="provider.status.configured" class="detail-sec">
      <h3 class="sec-title">
        {{ t("settings.models.modelList") }}
        <span class="sec-count">
          {{ t("settings.models.modelCount", { count: provider.models.length }) }}
        </span>

        <Button
          type="button"
          size="s"
          variant="ghost"
          color="accent"
          class="refresh-models"
          :disabled="refreshing"
          @click="reloadModels"
        >
          <RotateCcwIcon :class="['size-icon-sm', { 'is-spinning': refreshing }]" />
          {{ t("settings.models.refreshModels") }}
        </Button>
      </h3>

      <TextFieldRoot
        v-if="provider.models.length > MODEL_SEARCH_MIN"
        v-model="modelQuery"
        size="m"
        class="model-search"
        :placeholder="t('settings.models.searchModels')"
        :aria-label="t('settings.models.searchModels')"
      >
        <TextFieldSlot side="left">
          <SearchIcon class="size-icon" />
        </TextFieldSlot>
      </TextFieldRoot>

      <p v-if="refreshError" class="refresh-error">{{ refreshError }}</p>
      <EmptyState
        v-if="!provider.models.length"
        size="row"
        :title="t('settings.models.noModels')"
      />
      <ProviderModelList
        :provider="provider"
        :models="visibleModels"
        :compaction-defaults="compactionDefaults"
        @changed="emit('changed')"
      />
    </section>

    <AlertDialog v-model:open="confirmLogout">
      <AlertDialogContent class="logout-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t("settings.models.logoutTitle", { name: provider.name }) }}
          </AlertDialogTitle>

          <AlertDialogDescription>{{ t("settings.models.logoutBody") }}</AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="logout">
            {{ t("settings.models.logout") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@pig/ui/alert-dialog"
import { Button, IconButton } from "@pig/ui/button"
import { Badge } from "@pig/ui/badge"
import { EmptyState } from "@pig/ui/empty-state"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"
import { toastStatus } from "@pig/ui/toast"
import {
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  PenIcon,
  RotateCcwIcon,
  SearchIcon,
  UserIcon,
} from "@components/icons/index.js"
import VendorMark from "@components/icons/VendorMark.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import ProviderLoginPanel from "@features/settings/components/models/ProviderLoginPanel.vue"
import ProviderModelList from "@features/settings/components/models/ProviderModelList.vue"
import { useProviderLogin } from "@features/settings/hooks/use-provider-login.js"
import { errorMessage } from "@client/http.js"
import { copyProviderKey, logoutProvider, testProvider } from "@client/platform.js"
import { filterModels, providerStatusBadge } from "@features/settings/lib/provider-view.js"
import { useI18n } from "@i18n/index.js"
import type { CompactionDefaultsView, ProviderView } from "@/types/common-type.js"
import { CardList, CardRow } from "@pig/ui/card"

type AuthMethod = "apiKey" | "oauth" | "ambient"

const props = defineProps<{
  provider: ProviderView
  compactionDefaults?: CompactionDefaultsView | undefined
  editable?: boolean | undefined
  refreshModels?: (() => Promise<void>) | undefined
}>()
const emit = defineEmits<{ changed: []; edit: [] }>()
const { t } = useI18n()
const apiKey = ref("")
const editing = ref(false)
const copied = ref(false)
const confirmLogout = ref(false)
const preferred = ref<AuthMethod>()
const actionError = ref<string>()
const testing = ref(false)
const refreshing = ref(false)
const refreshError = ref<string>()
const testResult = ref<{ ok: boolean; text: string }>()
const MODEL_SEARCH_MIN = 8
const modelQuery = ref("")
const visibleModels = computed(() => filterModels(props.provider.models, modelQuery.value))
const storedMethod = computed<AuthMethod>(() => {
  if (props.provider.status.hint) return "apiKey"

  if (props.provider.status.configured) {
    const source = props.provider.status.source

    if (source === "environment" || source === "models_json_key") return "apiKey"

    if (source === "models_json_command" || source === "fallback") return "ambient"

    if (props.provider.capabilities.oauth) return "oauth"
    return "apiKey"
  }

  if (props.provider.capabilities.apiKey) return "apiKey"

  if (props.provider.capabilities.oauth) return "oauth"
  return "ambient"
})
const method = computed(() => preferred.value ?? storedMethod.value)
const canSwitch = computed(
  () => props.provider.capabilities.apiKey && props.provider.capabilities.oauth,
)
const canLogout = computed(() => {
  const source = props.provider.status.source
  return props.provider.status.configured && (source === "stored" || source === "runtime")
})
const canTest = computed(() => props.provider.status.configured && props.provider.models.length > 0)
const showStoredKey = computed(
  () => method.value === "apiKey" && Boolean(props.provider.status.hint) && !editing.value,
)
const showKeyInput = computed(
  () =>
    props.provider.kind !== "custom" &&
    method.value === "apiKey" &&
    props.provider.capabilities.apiKey &&
    !showStoredKey.value,
)
const maskedKey = computed(() => `••••••••••••${props.provider.status.hint ?? ""}`)
const methodLabel = computed(() => t(`settings.models.${method.value}`))
const badge = computed(() =>
  providerStatusBadge(props.provider, loginState.value.phase === "running"),
)
const badgeColor = computed<"success" | "warning" | "neutral">(() => {
  if (badge.value === "connected") return "success"

  if (badge.value === "authorizing") return "warning"
  return "neutral"
})
const {
  state: loginState,
  starting: loginStarting,
  start: startLogin,
  answer: answerLogin,
  reset: resetLogin,
} = useProviderLogin(
  () => props.provider.id,
  () => {
    emit("changed")
    editing.value = false
    apiKey.value = ""
    resetLogin()
  },
)
const loginKind = computed<"api_key" | "oauth">(() =>
  method.value === "oauth" ? "oauth" : "api_key",
)
const connectingKey = computed(
  () => loginStarting.value && loginKind.value === "api_key" && method.value === "apiKey",
)

async function reloadModels() {
  if (!props.refreshModels) return
  refreshing.value = true
  refreshError.value = undefined

  try {
    await props.refreshModels()
  } catch (cause) {
    refreshError.value = errorMessage(cause)
  } finally {
    refreshing.value = false
  }
}

async function runTest() {
  testing.value = true
  testResult.value = undefined

  try {
    const result = await testProvider(props.provider.id)

    testResult.value = result.ok
      ? { ok: true, text: t("settings.models.testOk", { ms: result.latencyMs ?? 0 }) }
      : { ok: false, text: result.message ?? t("common.error") }
  } catch (cause) {
    testResult.value = { ok: false, text: errorMessage(cause) }
  } finally {
    testing.value = false
  }
}

function toggleMethod() {
  preferred.value = method.value === "apiKey" ? "oauth" : "apiKey"
  apiKey.value = ""
  editing.value = false
  actionError.value = undefined
  resetLogin()
}

function cancelEdit() {
  editing.value = false
  apiKey.value = ""
}

function saveKey() {
  const key = apiKey.value.trim()

  if (!key) return
  actionError.value = undefined
  void startLogin("api_key", key)
}

async function copyKey() {
  try {
    const key = await copyProviderKey(props.provider.id)

    await navigator.clipboard.writeText(key)
    toastStatus(t("settings.models.keyCopied"), { tone: "success" })
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch (cause) {
    actionError.value = errorMessage(cause)
  }
}

async function logout() {
  try {
    await logoutProvider(props.provider.id)
    emit("changed")
  } catch (cause) {
    actionError.value = errorMessage(cause)
  }
}
</script>

<style scoped src="./provider-detail.css"></style>
