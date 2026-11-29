<template>
  <div
    ref="root"
    class="onboarding"
    role="dialog"
    aria-modal="true"
    aria-labelledby="onboarding-title"
    tabindex="-1"
    :data-step="step"
    :data-closing="closing || undefined"
    :data-exit="exit"
    @keydown="onKeyDown"
    @animationend="onRootAnimationEnd"
  >
    <div class="onboarding-drag" aria-hidden="true" />
    <WindowControls />

    <header class="onboarding-bar">
      <div class="onboarding-brand">
        <img src="/icon-192.png" width="15" height="15" alt="" />
        pig
      </div>
      <ol class="onboarding-progress" :aria-label="t('onboarding.progress')">
        <li
          v-for="(entry, position) in STEPS"
          :key="entry.id"
          :class="{ 'is-done': position <= index }"
          :aria-current="position === index ? 'step' : undefined"
        >
          <Tooltip v-if="position !== index && position <= reached">
            <TooltipTrigger>
              <template #render="{ props: part }">
                <button
                  v-bind="part"
                  type="button"
                  :aria-label="t(`onboarding.steps.${entry.id}`)"
                  @click="go(position)"
                />
              </template>
            </TooltipTrigger>
            <TooltipContent>{{ t(`onboarding.steps.${entry.id}`) }}</TooltipContent>
          </Tooltip>
          <span v-else class="sr-only">{{ t(`onboarding.steps.${entry.id}`) }}</span>
        </li>
      </ol>
      <div class="onboarding-bar-end">
        <Button v-if="step !== 'project'" variant="ghost" color="neutral" @click="dismiss()">
          {{ t("onboarding.skip") }}
        </Button>
      </div>
    </header>

    <div class="onboarding-body">
      <div class="onboarding-layout">
        <section
          :key="step"
          ref="stepEl"
          class="onboarding-step"
          :data-direction="direction"
          :data-phase="pending === undefined ? 'entering' : 'leaving'"
          @animationend.self="pending !== undefined && settle(pending)"
        >
          <template v-if="step === 'welcome'">
            <img class="onboarding-mark" src="/logo.png" width="112" height="112" alt="" />
            <h1 id="onboarding-title" data-focus class="onboarding-title" tabindex="-1">
              {{ t("onboarding.welcomeTitle") }}
            </h1>
            <p class="onboarding-lead">{{ t("onboarding.welcomeLead") }}</p>
            <footer class="onboarding-actions">
              <Button variant="solid" @click="advance">{{ t("onboarding.start") }}</Button>
            </footer>
          </template>

          <template v-else-if="step === 'profile'">
            <div class="onboarding-avatar-row">
              <label class="onboarding-avatar" :title="t('onboarding.changeAvatar')">
                <input class="sr-only" type="file" accept="image/*" @change="pickAvatar" />
                <span v-for="layer in avatarLayers" :key="layer.id" class="onboarding-avatar-art">
                  <img :src="layer.src" alt="" />
                </span>
                <span class="onboarding-avatar-edit" aria-hidden="true">
                  <ImageUpIcon class="size-icon" />
                </span>
              </label>
              <Button v-if="avatar" variant="ghost" color="neutral" size="s" @click="setAvatar('')">
                {{ t("onboarding.resetAvatar") }}
              </Button>
            </div>
            <h1 id="onboarding-title" class="onboarding-title">
              {{ t("onboarding.profileTitle") }}
            </h1>
            <p class="onboarding-lead">{{ avatarError || t("onboarding.profileLead") }}</p>
            <TextFieldRoot
              id="onboarding-name"
              v-model="name"
              class="onboarding-field"
              data-focus
              autocomplete="nickname"
              maxlength="64"
              :aria-label="t('onboarding.nameLabel')"
              :placeholder="t('onboarding.namePlaceholder')"
            />
            <StepActions @back="go(index - 1)" @next="advance" />
          </template>

          <template v-else-if="step === 'appearance'">
            <h1 id="onboarding-title" data-focus class="onboarding-title" tabindex="-1">
              {{ t("onboarding.appearanceTitle") }}
            </h1>
            <p class="onboarding-lead">{{ t("onboarding.appearanceLead") }}</p>
            <ThemeCards />
            <StepActions @back="go(index - 1)" @next="advance" />
          </template>

          <template v-else-if="step === 'models'">
            <h1 id="onboarding-title" data-focus class="onboarding-title" tabindex="-1">
              {{ t("onboarding.modelsTitle") }}
            </h1>
            <p class="onboarding-lead" role="status">{{ modelsLead }}</p>
            <ModelPicks
              :loading="models.loading.value"
              :error="models.error.value"
              :groups="models.groups.value"
              :picked="favorites"
              @toggle="toggleModel"
            />
            <Button
              class="onboarding-connect"
              variant="secondary"
              color="neutral"
              @click="openSettings('models')"
            >
              <PlugIcon class="size-icon" aria-hidden="true" />
              {{ t("onboarding.connectMore") }}
            </Button>
            <StepActions @back="go(index - 1)" @next="advance" />
          </template>

          <template v-else>
            <h1 id="onboarding-title" data-focus class="onboarding-title" tabindex="-1">
              {{ t("onboarding.projectTitle") }}
            </h1>
            <p class="onboarding-lead" :role="nav.navError.value ? 'alert' : undefined">
              {{ nav.navError.value || t("onboarding.projectLead") }}
            </p>
            <p class="onboarding-note">
              <LockIcon class="size-icon" aria-hidden="true" />
              <span>{{ t("onboarding.privacy") }}</span>
            </p>
            <footer class="onboarding-actions">
              <BackButton @click="go(index - 1)" />
              <div class="onboarding-actions-end">
                <Button variant="ghost" color="neutral" @click="dismiss()">
                  {{ t("onboarding.skipForNow") }}
                </Button>
                <Button
                  variant="solid"
                  :loading="choosing"
                  @click="chooseFolder"
                  @pointerenter="pointingFolder = true"
                  @pointerleave="pointingFolder = false"
                  @focus="pointingFolder = true"
                  @blur="pointingFolder = false"
                >
                  <FolderOpenIcon class="size-icon" aria-hidden="true" />
                  {{ t("onboarding.chooseFolder") }}
                </Button>
              </div>
            </footer>
          </template>
        </section>

        <div class="onboarding-preview" :data-receiving="receiving || undefined">
          <OnboardingPreview
            v-bind="preview"
            :hint="STEPS[index]?.hint"
            :new-project="step === 'project' ? (pointingFolder ? 'ready' : 'open') : undefined"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue"
import { FolderOpenIcon, ImageUpIcon, LockIcon, PlugIcon } from "@lucide/vue"
import { Button } from "@pig/ui/button"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"
import { updatePreferences, userPreferences } from "@client/preferences.js"
import WindowControls from "@components/layout/WindowControls.vue"
import { useI18n } from "@i18n/index.js"
import { useNav } from "@features/session-nav/index.js"
import { useGeneralPrefs, useSettingsDialog } from "@features/settings/index.js"
import BackButton from "@features/onboarding/components/BackButton.vue"
import ModelPicks from "@features/onboarding/components/ModelPicks.vue"
import OnboardingPreview from "@features/onboarding/components/OnboardingPreview.vue"
import StepActions from "@features/onboarding/components/StepActions.vue"
import ThemeCards from "@features/onboarding/components/ThemeCards.vue"
import { useOnboardingModels } from "@features/onboarding/hooks/use-onboarding-models.js"
import { avatarDataUrl } from "@features/onboarding/lib/avatar.js"
import { catchIn, fly, flyText, morphInto } from "@features/onboarding/lib/motion.js"
import "./onboarding.css"

const STEPS = [
  { id: "welcome", hint: undefined },
  { id: "profile", hint: "profile" },
  { id: "appearance", hint: undefined },
  { id: "models", hint: "model" },
  { id: "project", hint: undefined },
] as const
const DEFAULT_AVATAR = "/icon-192.png"

const { t } = useI18n()
const nav = useNav()
const { userName, setUserName } = useGeneralPrefs()
const { openSettings } = useSettingsDialog()
const models = useOnboardingModels()
const root = ref<HTMLElement>()
const stepEl = ref<HTMLElement>()
const index = ref(0)
const reached = ref(0)
const pending = ref<number>()
const direction = ref<"forward" | "back">("forward")
const closing = ref(false)
const exit = ref<"morph" | "fade">()
const name = ref(userName.value)
const shownName = ref(name.value)
const avatar = ref(userPreferences.value.userAvatar)
const shownAvatar = ref(avatar.value)
const avatarError = ref("")
const avatarLayers = ref([{ id: 0, src: avatar.value || DEFAULT_AVATAR }])
const receiving = ref(false)
const arriving = ref<string[]>([])
const landed = ref([...userPreferences.value.favoriteModels])
const pointingFolder = ref(false)
const choosing = ref(false)
const step = computed(() => STEPS[index.value]?.id ?? "welcome")
const favorites = computed(() => userPreferences.value.favoriteModels)
const modelsLead = computed(() => {
  if (favorites.value.length) return t("onboarding.modelsPicked", { count: favorites.value.length })
  return models.defaultModel.value ? t("onboarding.modelsLead") : t("onboarding.modelsLeadDefault")
})
const previewModel = (key: string, flying = false) => {
  const pick = models.find(key)
  return pick ? [{ key, provider: pick.provider, name: pick.name, arriving: flying }] : []
}
const preview = computed(() => ({
  name: shownName.value,
  avatar: shownAvatar.value || DEFAULT_AVATAR,
  models: [
    ...landed.value
      .filter((key) => favorites.value.includes(key))
      .flatMap((key) => previewModel(key)),
    ...arriving.value
      .filter((key) => !landed.value.includes(key))
      .flatMap((key) => previewModel(key, true)),
  ],
}))
let pendingTimer = 0

watch(
  step,
  () =>
    nextTick(() =>
      stepEl.value?.querySelector<HTMLElement>("[data-focus]")?.focus({ preventScroll: true }),
    ),
  { immediate: true },
)

watch(pending, async (next) => {
  if (next === undefined) return
  await nextTick()

  if (!stepEl.value?.getAnimations().length) settle(next)
  else pendingTimer = window.setTimeout(() => settle(next), 400)
})

function settle(next: number) {
  window.clearTimeout(pendingTimer)
  index.value = next
  reached.value = Math.max(reached.value, next)
  pending.value = undefined
}

function setAvatar(src: string) {
  avatar.value = src
  avatarError.value = ""
  const top = avatarLayers.value.at(-1)!
  avatarLayers.value = [top, { id: top.id + 1, src: src || DEFAULT_AVATAR }]
  updatePreferences({ userAvatar: src })
}

async function pickAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ""

  if (!file) return

  try {
    setAvatar(await avatarDataUrl(file))
  } catch {
    avatarError.value = t("onboarding.avatarFailed")
  }
}

function handOverProfile(forward: boolean) {
  setUserName(name.value)
  const host = root.value
  const target = host?.querySelector(".onboarding-preview")
  const sync = () => {
    shownName.value = name.value
    shownAvatar.value = avatar.value
  }

  if (!forward || !host || !target) return sync()
  receiving.value = true
  void Promise.all([
    fly(
      [...host.querySelectorAll(".onboarding-avatar-art")].at(-1),
      target.querySelector('[data-land="avatar"]'),
      host,
      { duration: 820 },
    ),
    flyText(
      name.value.trim(),
      host.querySelector<HTMLInputElement>("#onboarding-name"),
      target.querySelector('[data-land="name"]'),
      host,
    ),
  ]).then(() => {
    sync()
    receiving.value = false
    catchIn(target.querySelector('[data-land="profile"]'))
  })
}

function go(next: number) {
  const clamped = Math.min(STEPS.length - 1, Math.max(0, next))

  if (clamped === index.value || pending.value !== undefined || closing.value) return

  if (step.value === "profile") handOverProfile(clamped > index.value)

  if (step.value === "models" && clamped > index.value) void models.adoptDefault(favorites.value)
  pointingFolder.value = false
  direction.value = clamped > index.value ? "forward" : "back"
  pending.value = clamped
}

function advance() {
  if (pending.value !== undefined || closing.value) return

  if (step.value === "project") void chooseFolder()
  else go(index.value + 1)
}

async function chooseFolder() {
  if (choosing.value) return
  choosing.value = true

  try {
    if (await nav.addWorkspace()) dismiss()
  } finally {
    choosing.value = false
  }
}

async function sendModel(key: string) {
  const host = root.value
  arriving.value = [...arriving.value, key]
  await nextTick()
  await fly(
    host?.querySelector(`[data-pick="${CSS.escape(key)}"] .onboarding-pick-mark > *`),
    host?.querySelector(`.onboarding-preview [data-land="model-${CSS.escape(key)}"] > *`),
    host,
    { duration: 820 },
  )
  arriving.value = arriving.value.filter((item) => item !== key)

  if (!landed.value.includes(key)) landed.value = [...landed.value, key]
  catchIn(host?.querySelector('.onboarding-preview [data-land="model"]'))
}

function toggleModel(key: string) {
  const picked = favorites.value.includes(key)
  updatePreferences({
    favoriteModels: picked
      ? favorites.value.filter((item) => item !== key)
      : [...favorites.value, key],
  })

  if (!picked) return void sendModel(key)
  landed.value = landed.value.filter((item) => item !== key)
  arriving.value = arriving.value.filter((item) => item !== key)
}

function leave() {
  if (step.value === "profile") setUserName(name.value)
  updatePreferences({ onboarded: true })
}

function dismiss() {
  if (closing.value) return
  closing.value = true
  const morph = morphInto(root.value, async () => {
    leave()
    await nextTick()
  })
  exit.value = morph ? "morph" : "fade"
}

function onRootAnimationEnd(event: AnimationEvent) {
  if (exit.value === "fade" && event.target === root.value) leave()
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== "Enter" || event.defaultPrevented || event.isComposing) return
  const target = event.target instanceof HTMLElement ? event.target : null

  if (target?.closest("button, a, textarea, [type='file']")) return
  event.preventDefault()
  advance()
}

onBeforeUnmount(() => window.clearTimeout(pendingTimer))
</script>
