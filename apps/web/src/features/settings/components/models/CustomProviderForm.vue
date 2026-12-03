<template>
  <section class="custom-form">
    <header class="detail-head">
      <span class="detail-mark">
        <VendorMark :vendor="draft.id" :name="displayName" :size="26" />
      </span>

      <div class="detail-copy">
        <h2 class="provider-detail-title">{{ displayName }}</h2>

        <div class="detail-sub">
          <span v-if="draft.id" class="detail-id">{{ draft.id }}</span>

          <Badge size="s" variant="soft" color="neutral">
            {{ t("settings.models.group.custom") }}
          </Badge>
        </div>
      </div>
    </header>

    <section class="detail-sec">
      <h3 class="sec-title">{{ t("settings.models.basicInfo") }}</h3>

      <div class="form-grid">
        <Field class="field">
          <FieldLabel class="field-label">
            {{ t("settings.models.providerId") }}
            <span class="required">*</span>
          </FieldLabel>

          <TextFieldRoot
            v-model="draft.id"
            size="s"
            class="field-input"
            :disabled="isEdit"
            :invalid="errorField === 'id'"
          />
        </Field>

        <Field class="field">
          <FieldLabel class="field-label">{{ t("settings.models.displayName") }}</FieldLabel>
          <TextFieldRoot
            v-model="draft.name"
            size="s"
            class="field-input"
            :placeholder="t('settings.models.displayNameOptional')"
          />
        </Field>

        <Field class="field">
          <FieldLabel class="field-label">
            {{ t("settings.models.baseUrl") }}
            <span class="required">*</span>
          </FieldLabel>

          <TextFieldRoot
            v-model="draft.baseUrl"
            size="s"
            class="field-input"
            :invalid="errorField === 'baseUrl'"
          />
        </Field>

        <Field class="field">
          <FieldLabel class="field-label">
            {{ t("settings.models.apiType") }}
            <span class="required">*</span>
          </FieldLabel>

          <Select
            size="s"
            :model-value="draft.api"
            @update:model-value="(v: unknown) => (draft.api = String(v))"
          >
            <SelectTrigger class="api-select" :aria-label="t('settings.models.apiType')" />

            <SelectContent>
              <SelectItem v-for="api in KNOWN_MODEL_APIS" :key="api" :value="api">
                {{ api }}
              </SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <Field class="field span-2">
          <FieldLabel class="field-label">
            {{ t("settings.models.apiKey") }}
            <SettingTip :text="t('settings.models.apiKeyHint')" />
          </FieldLabel>

          <TextFieldRoot
            v-model="draft.apiKey"
            size="s"
            type="password"
            class="field-input"
            autocomplete="off"
            :placeholder="keyPlaceholder"
          />
        </Field>
      </div>

      <p v-if="errorField" class="error">{{ t("settings.models.required") }}</p>
      <Banner
        v-if="actionError"
        color="danger"
        size="s"
        dismissible
        class="action-error"
        @close="actionError = undefined"
      >
        {{ actionError }}
      </Banner>
    </section>

    <CustomProviderAdvanced :model-value="draft" />

    <section class="detail-sec">
      <h3 class="sec-title">
        {{ t("settings.models.modelList") }}
        <span class="sec-count">
          {{ t("settings.models.modelCount", { count: draft.models.length }) }}
        </span>

        <Button
          type="button"
          size="s"
          variant="ghost"
          color="accent"
          class="add-model"
          @click="addModel"
        >
          + {{ t("settings.models.addModel") }}
        </Button>
      </h3>

      <div class="model-cards">
        <CustomModelCard
          v-for="(item, index) in draft.models"
          :key="index"
          :model-value="item"
          :provider-id="draft.id"
          :provider-name="displayName"
          @remove="removeModel(index)"
        />
      </div>
    </section>

    <div class="actions">
      <Button v-if="isEdit" size="s" variant="outline" color="danger" @click="confirmDelete = true">
        {{ t("settings.models.deleteProvider") }}
      </Button>

      <Button size="s" variant="outline" @click="emit('cancel')">
        {{ t("common.cancel") }}
      </Button>

      <Button size="s" :loading="saving" @click="save">{{ t("common.save") }}</Button>
    </div>

    <AlertDialog v-model:open="confirmDelete">
      <AlertDialogContent class="delete-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t("settings.models.deleteProviderTitle", { name: displayName }) }}
          </AlertDialogTitle>

          <AlertDialogDescription>
            {{ t("settings.models.deleteProviderBody") }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="remove">
            {{ t("settings.models.deleteProvider") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue"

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
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { toastStatus } from "@pig/ui/toast"
import { Badge } from "@pig/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@pig/ui/select"
import { Field, FieldLabel } from "@pig/ui/field"
import { TextFieldRoot } from "@pig/ui/text-field"
import { KNOWN_MODEL_APIS } from "@pig/protocol"
import VendorMark from "@components/icons/VendorMark.vue"
import SettingTip from "@features/settings/components/SettingTip.vue"
import CustomModelCard from "@features/settings/components/models/CustomModelCard.vue"
import CustomProviderAdvanced from "@features/settings/components/models/CustomProviderAdvanced.vue"
import {
  customProviderPayload,
  type CustomModelDraft,
  type CustomProviderDraft,
} from "@features/settings/lib/provider-view.js"
import { deleteCustomProvider, saveCustomProvider } from "@client/platform.js"
import { errorMessage } from "@client/http.js"
import { useI18n } from "@i18n/index.js"
import type { ProviderView } from "@/types/common-type.js"

const props = defineProps<{ provider?: ProviderView }>()
const emit = defineEmits<{ saved: [id: string]; deleted: [id: string]; cancel: [] }>()
const { t } = useI18n()
const saving = ref(false)
const confirmDelete = ref(false)
const errorField = ref<"id" | "baseUrl">()
const actionError = ref<string>()
const draft = reactive<CustomProviderDraft>(toDraft(props.provider))
const isEdit = computed(() => Boolean(props.provider))
const displayName = computed(() => draft.name || draft.id || t("settings.models.newProvider"))
const keyPlaceholder = computed(() =>
  props.provider?.status.configured ? t("settings.models.keySet") : "sk-…",
)
function toDraft(provider: ProviderView | undefined): CustomProviderDraft {
  if (!provider) {
    return {
      id: "",
      name: "",
      baseUrl: "",
      api: "openai-completions",
      apiKey: "",
      authHeader: false,
      thinkingFormat: "",
      headers: [],
      models: [],
    }
  }

  return {
    id: provider.id,
    name: provider.name,
    baseUrl: provider.baseUrl ?? "",
    api: provider.api ?? "openai-completions",
    apiKey: "",
    authHeader: provider.authHeader ?? false,
    thinkingFormat: provider.compat?.thinkingFormat ?? "",
    headers: Object.entries(provider.headers ?? {}).map(([key, value]) => ({ key, value })),
    models: provider.models.map((model): CustomModelDraft => ({
      id: model.id,
      name: model.name,
      contextWindow: String(model.contextWindow ?? ""),
      maxTokens: String(model.maxTokens ?? ""),
      reasoning: model.reasoning,
      image: Array.isArray(model.input) && model.input.includes("image"),
      costInput: model.cost ? String(model.cost.input) : "",
      costOutput: model.cost ? String(model.cost.output) : "",
      ...(model.samplingParams ? { samplingParams: model.samplingParams } : {}),
    })),
  }
}

function addModel() {
  draft.models.push({
    id: "",
    name: "",
    contextWindow: "",
    maxTokens: "",
    reasoning: false,
    image: false,
    costInput: "",
    costOutput: "",
  })
}

function removeModel(index: number) {
  draft.models.splice(index, 1)
}

async function save() {
  const result = customProviderPayload(draft)

  if (!result.ok) {
    errorField.value = result.field
    return
  }

  errorField.value = undefined
  actionError.value = undefined
  saving.value = true

  try {
    await saveCustomProvider(result.payload)
    toastStatus(t("settings.models.providerSaved"), { tone: "success" })
    emit("saved", result.payload.id)
  } catch (cause) {
    actionError.value = errorMessage(cause)
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.provider) return
  actionError.value = undefined

  try {
    await deleteCustomProvider(props.provider.id)
    toastStatus(t("settings.models.providerDeleted"), { tone: "success" })
    emit("deleted", props.provider.id)
  } catch (cause) {
    actionError.value = errorMessage(cause)
  }
}
</script>

<style scoped>
.detail-head {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding-block-end: var(--space-md);
}

.detail-mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
}

.detail-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.provider-detail-title {
  margin: 0;
  color: var(--fg);
  font-size: var(--text-title);
  font-weight: var(--font-weight-semibold);
  line-height: 1.2;
}

.detail-sub {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.detail-sec {
  padding-block-start: var(--space-md);
}

.sec-title {
  display: flex;
  align-items: baseline;
  gap: var(--space-xs);
  margin: 0 0 var(--space-sm);
  color: var(--fg-secondary);
  font-size: var(--text-body);
  font-weight: var(--font-weight-semibold);
  line-height: var(--text-body--line-height);
}

.sec-count {
  color: var(--fg-secondary);
  font-weight: var(--font-weight-normal);
}

.add-model {
  margin-inline-start: auto;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-sm);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.span-2 {
  grid-column: 1 / -1;
}

.field-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.required {
  margin-inline-start: 2px;
  color: var(--danger-text);
}

.field-input {
  font-size: var(--text-meta);
}

.api-select {
  width: 100%;
}

.error {
  margin: var(--space-xs) 0 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
}

.model-cards {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-xs);
  margin-block-start: var(--space-md);
}

.delete-dialog {
  max-inline-size: 26rem;
}

@media (max-width: 560px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
