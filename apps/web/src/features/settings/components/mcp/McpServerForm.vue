<template>
  <form class="mcp-form" @submit.prevent="submit">
    <Field :invalid="Boolean(nameError)">
      <FieldLabel>{{ t("settings.mcp.form.name") }}</FieldLabel>
      <TextFieldRoot v-model="draft.name" size="m" class="mono" :invalid="Boolean(nameError)" />
      <FieldError v-if="nameError" match>{{ nameError }}</FieldError>
    </Field>

    <TabsRoot v-model="draft.transport">
      <TabsList variant="segmented" size="s" :aria-label="t('settings.mcp.form.transport')">
        <TabsTrigger value="stdio">{{ t("settings.mcp.form.stdio") }}</TabsTrigger>
        <TabsTrigger value="http">{{ t("settings.mcp.form.http") }}</TabsTrigger>
      </TabsList>
    </TabsRoot>

    <template v-if="draft.transport === 'stdio'">
      <Field>
        <FieldLabel>{{ t("settings.mcp.form.command") }}</FieldLabel>
        <TextFieldRoot v-model="draft.command" size="m" class="mono" placeholder="npx" />
      </Field>

      <Field>
        <span class="label-row">
          <FieldLabel>{{ t("settings.mcp.form.args") }}</FieldLabel>
          <SettingTip :text="t('settings.mcp.form.argsTip')" />
        </span>

        <TextFieldRoot
          v-model="draft.args"
          size="m"
          class="mono"
          :placeholder="t('settings.mcp.form.argsHint')"
        />
      </Field>

      <McpKvRows v-model="draft.env" :label="t('settings.mcp.form.env')" />
    </template>

    <template v-else>
      <Field>
        <FieldLabel>{{ t("settings.mcp.form.url") }}</FieldLabel>
        <TextFieldRoot v-model="draft.url" size="m" class="mono" placeholder="https://" />
      </Field>

      <McpKvRows v-model="draft.headers" :label="t('settings.mcp.form.headers')" />

      <Collapsible v-model:open="oauthOpen">
        <span class="label-row">
          <CollapsibleTrigger>
            <template #render="{ props: part }">
              <button v-bind="part" type="button" class="fold-trigger">
                <span>{{ t("settings.mcp.form.oauthSection") }}</span>
                <ChevronRightIcon class="fold-chevron" :data-open="oauthOpen ? '' : undefined" />
              </button>
            </template>
          </CollapsibleTrigger>

          <SettingTip :text="t('settings.mcp.form.oauthTip')" />
        </span>

        <CollapsibleContent>
          <div class="advanced">
            <Field class="field-stack">
              <span class="label-row">
                <FieldLabel>{{ t("settings.mcp.form.oauthClientRegistration") }}</FieldLabel>
                <SettingTip :text="t('settings.mcp.form.oauthRegistrationTip')" />
              </span>

              <Select
                size="m"
                :model-value="draft.oauthClientRegistration || UNSET"
                @update:model-value="onRegistration"
              >
                <SelectTrigger
                  class="form-select"
                  :aria-label="t('settings.mcp.form.oauthClientRegistration')"
                >
                  {{ registrationLabel(draft.oauthClientRegistration) }}
                </SelectTrigger>

                <SelectContent>
                  <SelectItem :value="UNSET">
                    {{ t("settings.mcp.form.oauthRegistrationUnset") }}
                  </SelectItem>

                  <SelectItem v-for="option in REGISTRATIONS" :key="option" :value="option">
                    {{ registrationLabel(option) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel>{{ t("settings.mcp.form.oauthClientId") }}</FieldLabel>
              <TextFieldRoot v-model="draft.oauthClientId" size="m" class="mono" />
            </Field>

            <Field>
              <FieldLabel>{{ t("settings.mcp.form.oauthClientSecret") }}</FieldLabel>
              <TextFieldRoot v-model="draft.oauthClientSecret" size="m" type="password" />
            </Field>

            <Field>
              <FieldLabel>{{ t("settings.mcp.form.oauthScope") }}</FieldLabel>
              <TextFieldRoot v-model="draft.oauthScope" size="m" class="mono" />
            </Field>

            <Field>
              <FieldLabel>{{ t("settings.mcp.form.oauthCallbackUrl") }}</FieldLabel>
              <TextFieldRoot v-model="draft.oauthCallbackUrl" size="m" class="mono" />
            </Field>

            <Field>
              <FieldLabel>{{ t("settings.mcp.form.oauthCallbackPort") }}</FieldLabel>
              <TextFieldRoot
                v-model="draft.oauthCallbackPort"
                size="m"
                inputmode="numeric"
                :placeholder="t('settings.mcp.form.oauthCallbackPortPlaceholder')"
              />
            </Field>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </template>

    <Field>
      <FieldLabel>{{ t("settings.mcp.form.description") }}</FieldLabel>
      <TextFieldRoot v-model="draft.description" size="m" />
    </Field>

    <Field class="field-inline">
      <FieldLabel>{{ t("settings.mcp.form.enabled") }}</FieldLabel>
      <Switch v-model="draft.enabled" size="s" />
    </Field>

    <Collapsible v-model:open="advanced">
      <CollapsibleTrigger>
        <template #render="{ props: part }">
          <button v-bind="part" type="button" class="fold-trigger">
            <span>{{ t("settings.mcp.form.advanced") }}</span>
            <ChevronRightIcon class="fold-chevron" :data-open="advanced ? '' : undefined" />
          </button>
        </template>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div class="advanced">
          <Field v-if="draft.transport === 'http' && scope === 'global'" class="field-stack">
            <span class="label-row">
              <FieldLabel>{{ t("settings.mcp.form.authProvider") }}</FieldLabel>
              <SettingTip :text="t('settings.mcp.form.authProviderTip')" />
            </span>

            <Select
              size="m"
              :model-value="draft.authProvider || NONE"
              @update:model-value="draft.authProvider = $event === NONE ? '' : String($event)"
            >
              <SelectTrigger class="form-select" :aria-label="t('settings.mcp.form.authProvider')">
                {{ providerLabel }}
              </SelectTrigger>

              <SelectContent>
                <SelectItem :value="NONE">{{ t("settings.mcp.form.authProviderNone") }}</SelectItem>

                <SelectItem v-for="provider in providers" :key="provider.id" :value="provider.id">
                  {{ provider.name }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field class="field-stack">
            <span class="label-row">
              <FieldLabel>{{ t("settings.mcp.exposure") }}</FieldLabel>
              <SettingTip :text="t('settings.mcp.form.exposureTip')" />
            </span>

            <Select v-model="draft.exposure" size="m">
              <SelectTrigger class="form-select" :aria-label="t('settings.mcp.exposure')">
                {{ draft.exposure }}
              </SelectTrigger>

              <SelectContent>
                <SelectItem v-for="option in EXPOSURES" :key="option" :value="option">
                  {{ option }} · {{ t(`settings.mcp.exposureHint.${option}`) }}
                </SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel>{{ t("settings.mcp.form.timeout") }}</FieldLabel>
            <TextFieldRoot v-model="draft.timeout" size="m" inputmode="numeric" placeholder="30" />
          </Field>

          <Field v-if="draft.transport === 'stdio'">
            <FieldLabel>{{ t("settings.mcp.form.cwd") }}</FieldLabel>
            <TextFieldRoot
              v-model="draft.cwd"
              size="m"
              class="mono"
              :placeholder="t('settings.mcp.form.cwdPlaceholder')"
            />
          </Field>
        </div>
      </CollapsibleContent>
    </Collapsible>

    <div class="form-footer">
      <Button type="button" size="s" variant="outline" @click="emit('cancel')">
        {{ t("common.cancel") }}
      </Button>

      <Button
        type="submit"
        size="s"
        :variant="inline ? 'secondary' : 'solid'"
        color="accent"
        :loading="saving"
      >
        {{ t("common.save") }}
      </Button>
    </div>

    <Banner v-if="saveError" color="danger" variant="surface" size="s">{{ saveError }}</Banner>
  </form>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue"
import type { McpServerView } from "@pig/protocol"

import { ChevronRightIcon } from "@components/icons/index.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import McpKvRows from "@features/settings/components/mcp/McpKvRows.vue"
import type { McpState } from "@features/settings/hooks/use-mcp.js"
import {
  configFromDraft,
  draftFromConfig,
  EXPOSURES,
  REGISTRATIONS,
  type OAuthRegistration,
} from "@features/settings/lib/mcp-draft.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@pig/ui/collapsible"
import { Field, FieldError, FieldLabel } from "@pig/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { Switch } from "@pig/ui/switch"
import { TabsList, TabsRoot, TabsTrigger } from "@pig/ui/tabs"
import { TextFieldRoot } from "@pig/ui/text-field"

const NONE = "__none__"
const UNSET = "__unset__"
const REGISTRATION_KEYS = {
  auto: "settings.mcp.form.oauthRegistrationAuto",
  dcr: "settings.mcp.form.oauthRegistrationDcr",
  cimd: "settings.mcp.form.oauthRegistrationCimd",
} as const
const props = defineProps<{
  state: McpState
  scope: string
  server?: McpServerView | undefined
  inline?: boolean | undefined
}>()
const emit = defineEmits<{ saved: [name: string]; cancel: [] }>()
const { t } = useI18n()
const draft = reactive(draftFromConfig(props.server?.name ?? "", props.server?.config ?? {}))
const advanced = ref(
  Boolean(
    props.server &&
    (draft.exposure !== "codemode" || draft.timeout || draft.cwd || draft.authProvider),
  ),
)
const oauthOpen = ref(false)
const saving = ref(false)
const saveError = ref<string>()
const touched = ref(false)
const nameError = computed(() =>
  touched.value && !/^[\w-]+$/.test(draft.name.trim())
    ? t("settings.mcp.form.nameInvalid")
    : undefined,
)
const providers = computed(() => {
  const list = props.state.connectedProviders.value
  const current = draft.authProvider.trim()
  return current && !list.some((provider) => provider.id === current)
    ? [...list, { id: current, name: current }]
    : list
})
const providerLabel = computed(
  () =>
    providers.value.find((provider) => provider.id === draft.authProvider)?.name ??
    t("settings.mcp.form.authProviderNone"),
)

function registrationLabel(value: OAuthRegistration) {
  return value ? t(REGISTRATION_KEYS[value]) : t("settings.mcp.form.oauthRegistrationUnset")
}

function onRegistration(value: unknown) {
  draft.oauthClientRegistration = value === UNSET ? "" : (value as OAuthRegistration)
}

async function submit() {
  touched.value = true

  if (nameError.value) return
  saving.value = true

  try {
    const name = draft.name.trim()

    saveError.value = await props.state.save(name, configFromDraft(draft, props.server?.config), {
      previousName: props.server?.name,
    })

    if (!saveError.value) emit("saved", name)
  } finally {
    saving.value = false
  }
}

onMounted(() => void props.state.loadProviders())
</script>

<style scoped>
.mcp-form,
.advanced {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.advanced {
  padding-block-start: var(--space-sm);
}

.form-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-xs);
}

.mono {
  font-family: var(--font-mono);
}

.label-row {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
}

.field-stack {
  align-items: flex-start;
}

.form-select {
  width: min(100%, 20rem);
  min-width: 14rem;
}

.field-inline {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.fold-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-2xs) var(--space-xs);
  margin-inline-start: calc(var(--space-xs) * -1);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--fg-secondary);
  font: inherit;
  font-size: var(--text-meta);
  cursor: pointer;
}

.fold-trigger:hover,
.fold-trigger[aria-expanded="true"] {
  color: var(--fg);
}

.fold-trigger:focus-visible {
  outline: 2px solid var(--accent-text);
  outline-offset: 2px;
}

.fold-chevron {
  flex: none;
  color: var(--fg-muted);
  transition: transform var(--duration-fast) var(--ease-out);
}

.fold-trigger:hover .fold-chevron,
.fold-trigger[aria-expanded="true"] .fold-chevron {
  color: var(--fg);
}

.fold-chevron[data-open] {
  transform: rotate(90deg);
}
</style>
