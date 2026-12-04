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
import "./components/onboarding.css"
import { durationOf } from "@utils/motion.js"

const ARC_SAMPLES = 18

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

function onScreen(element: Element | null | undefined): element is HTMLElement | SVGElement {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return false

  if (typeof element.animate !== "function") return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

type Flight = { anchor?: "center" | "start"; scale?: number; duration?: number }

function settled(animation: Animation, duration: number): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, duration + 250)
    animation.finished.then(finish, finish)
  })
}

function throwGhost(
  ghost: HTMLElement,
  from: DOMRect,
  target: HTMLElement | SVGElement,
  host: HTMLElement,
  flight: Flight,
): Promise<void> {
  const to = target.getBoundingClientRect()
  const anchor = flight.anchor ?? "center"
  const scale = flight.scale ?? to.height / from.height
  const startX = anchor === "center" ? from.left + from.width / 2 : from.left
  const endX = anchor === "center" ? to.left + to.width / 2 : to.left
  const dx = endX - startX
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  const lift = Math.min(140, Math.hypot(dx, dy) * 0.3)
  const controlX = dx / 2
  const controlY = dy / 2 - lift

  Object.assign(ghost.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    transformOrigin: anchor === "center" ? "50% 50%" : "0 50%",
  })
  ghost.classList.add("onboarding-flyer")
  ghost.setAttribute("aria-hidden", "true")
  host.append(ghost)

  const frames: Keyframe[] = []

  for (let step = 0; step <= ARC_SAMPLES; step += 1) {
    const t = step / ARC_SAMPLES
    const x = 2 * (1 - t) * t * controlX + t * t * dx
    const y = 2 * (1 - t) * t * controlY + t * t * dy
    const s = 1 + (scale - 1) * t + Math.sin(Math.PI * t) * 0.08
    frames.push({ offset: t, transform: `translate(${x}px, ${y}px) scale(${s})` })
  }

  const duration = flight.duration ?? 760
  const animation = ghost.animate(frames, {
    duration,
    easing: token("--ease-smooth"),
    fill: "forwards",
  })
  return settled(animation, duration).then(() => {
    window.setTimeout(() => ghost.remove(), 34)
  })
}

function fly(
  source: Element | null | undefined,
  target: Element | null | undefined,
  host: HTMLElement | null | undefined,
  flight: Flight = {},
): Promise<void> {
  if (!host || !onScreen(source) || !onScreen(target) || prefersReducedMotion())
    return Promise.resolve()
  const ghost = document.createElement("div")
  ghost.append(source.cloneNode(true))
  return throwGhost(ghost, source.getBoundingClientRect(), target, host, flight)
}

function flyText(
  text: string,
  field: HTMLInputElement | null | undefined,
  target: Element | null | undefined,
  host: HTMLElement | null | undefined,
): Promise<void> {
  if (!text || !host || !onScreen(field) || !onScreen(target) || prefersReducedMotion())
    return Promise.resolve()
  const fieldStyle = getComputedStyle(field)
  const box = field.getBoundingClientRect()
  const inset =
    Number.parseFloat(fieldStyle.paddingLeft) + Number.parseFloat(fieldStyle.borderLeftWidth)
  const fontSize = Number.parseFloat(fieldStyle.fontSize)
  const from = new DOMRect(box.left + inset, box.top, box.width - inset * 2, box.height)
  const ghost = document.createElement("div")
  ghost.textContent = text
  ghost.classList.add("onboarding-flyer-text")
  Object.assign(ghost.style, {
    font: fieldStyle.font,
    letterSpacing: fieldStyle.letterSpacing,
    lineHeight: `${box.height}px`,
    color: fieldStyle.color,
  })
  return throwGhost(ghost, from, target, host, {
    anchor: "start",
    scale: Number.parseFloat(getComputedStyle(target).fontSize) / fontSize,
    duration: 700,
  })
}

function catchIn(target: Element | null | undefined): void {
  if (!onScreen(target) || prefersReducedMotion()) return
  target.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.07)", offset: 0.28 },
      { transform: "scale(0.985)", offset: 0.62 },
      { transform: "scale(1)" },
    ],
    { duration: 520, easing: "ease-out" },
  )
}

const counterparts = () => ({
  window: ".shell",
  rail: ".sidebar",
  "sidebar-toggle": ".nav-titlebar .nav-btn",
  "new-chat": ".nav-primary",
  filter: `.nav-tool[aria-label="${t("session.filterByWorkspace")}"]`,
  "add-project": `.nav-tool[aria-label="${t("session.addFolder")}"]`,
  search: '.nav-tool[aria-label="搜索"]',
  session: ".session-row .session-card",
  profile: ".footer-profile",
  settings: ".footer-btn",
  topbar: ".workbench-header",
  composer: ".composer-card",
  model: ".composer-card .selector",
  send: ".composer-card .send",
})
type Part = keyof ReturnType<typeof counterparts>

const ANCHORS = {
  window: "corner",
  rail: "corner",
  "sidebar-toggle": "center",
  "new-chat": "text",
  filter: "center",
  "add-project": "center",
  search: "center",
  session: "text",
  profile: "text",
  settings: "center",
  topbar: "text",
  composer: "bottom",
  model: "text",
  send: "center",
} as const satisfies Record<Part, "corner" | "bottom" | "center" | "text">

const LEAVING = {
  bar: ".onboarding-bar",
  question: ".onboarding-step",
  thread: ".onboarding-preview .pv-thread",
} as const

type Measure = { width: number; height: number; font: number; x: number; y: number }

function textAnchor(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const line = range.getClientRects()[0]

    if (line && line.width > 0) {
      const font = Number.parseFloat(getComputedStyle(node.parentElement ?? element).fontSize)
      return { x: line.left, y: line.top + line.height / 2, font }
    }
  }

  return undefined
}

function measure(element: HTMLElement | SVGElement, part: Part): Measure {
  const box = element.getBoundingClientRect()
  const anchor = ANCHORS[part]
  const font = Number.parseFloat(getComputedStyle(element).fontSize)
  const at = (x: number, y: number) => ({ width: box.width, height: box.height, font, x, y })

  if (anchor === "corner") return at(0, 0)

  if (anchor === "bottom") return at(0, box.height)

  if (anchor === "center") return at(box.width / 2, box.height / 2)
  const point = textAnchor(element)

  if (!point) return at(0, 0)
  return { ...at(point.x - box.left, point.y - box.top), font: point.font }
}

function morphInto(
  layer: Element | null | undefined,
  leave: () => Promise<void>,
): Promise<void> | undefined {
  const preview = layer?.querySelector(".onboarding-preview")

  if (
    !layer ||
    !preview ||
    !onScreen(preview.querySelector(".pv-window")) ||
    prefersReducedMotion() ||
    typeof document.startViewTransition !== "function"
  )
    return undefined
  const root = document.documentElement
  const named: (HTMLElement | SVGElement)[] = []
  const name = (element: HTMLElement | SVGElement, part: string) => {
    element.style.viewTransitionName = `onboarding-${part}`
    named.push(element)
  }

  for (const [part, selector] of Object.entries(LEAVING)) {
    const element = layer.querySelector(selector)

    if (onScreen(element)) name(element, part)
  }

  const targets = counterparts()
  const from = new Map<Part, Measure>()
  const to = new Map<Part, Measure>()

  for (const part of Object.keys(targets) as Part[]) {
    const element = preview.querySelector(`[data-morph="${part}"]`)

    if (!onScreen(element)) continue
    name(element, part)
    from.set(part, measure(element, part))
  }

  root.dataset.onboardingMorph = ""
  const transition = document.startViewTransition(async () => {
    await leave()

    for (const part of from.keys()) {
      const element = document.querySelector(targets[part])

      if (!onScreen(element)) continue
      name(element, part)
      to.set(part, measure(element, part))
    }
  })
  void transition.ready.then(
    () => {
      const timing = {
        duration: durationOf("--duration-slower"),
        easing: token("--ease-smooth"),
        fill: "both",
      } as const
      const move = (pseudo: string, transforms: [string, string]) =>
        root.animate({ transform: transforms }, { ...timing, pseudoElement: pseudo })

      for (const [part, a] of from) {
        const b = to.get(part)

        if (!b) continue
        const k = b.font / a.font
        const pseudo = (side: "old" | "new") => `::view-transition-${side}(onboarding-${part})`

        if (part === "window") {
          root.animate(
            {
              borderRadius: [
                getComputedStyle(preview.querySelector(".pv-window")!).borderRadius,
                "0px",
              ],
            },
            { ...timing, pseudoElement: `::view-transition-group(onboarding-${part})` },
          )
        } else {
          move(pseudo("old"), [
            "translate(0, 0) scale(1)",
            `translate(${b.x - a.x * k}px, ${b.y - a.y * k}px) scale(${k})`,
          ])
        }

        move(pseudo("new"), [
          `translate(${a.x - b.x / k}px, ${a.y - b.y / k}px) scale(${1 / k})`,
          "translate(0, 0) scale(1)",
        ])
      }
    },
    () => undefined,
  )
  const clear = () => {
    for (const element of named) element.style.removeProperty("view-transition-name")
    delete root.dataset.onboardingMorph
  }

  return transition.finished.then(clear, clear)
}

const SIZE = 128

async function avatarDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement("canvas")

  canvas.width = SIZE
  canvas.height = SIZE
  canvas
    .getContext("2d")
    ?.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      SIZE,
      SIZE,
    )
  bitmap.close()
  return canvas.toDataURL("image/webp", 0.86)
}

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
