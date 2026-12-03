<template>
  <div class="prompt-editor">
    <div class="editor-head">
      <TabsRoot v-if="!readonly" v-model="tab">
        <TabsList variant="segmented" size="s" :aria-label="title">
          <TabsTrigger value="preview">{{ t("settings.prompts.preview") }}</TabsTrigger>
          <TabsTrigger value="edit">{{ t("settings.prompts.edit") }}</TabsTrigger>
        </TabsList>
      </TabsRoot>

      <Button
        v-if="readonly"
        type="button"
        size="s"
        variant="outline"
        class="head-action"
        @click="emit('jumpGlobal')"
      >
        {{ t("settings.prompts.jumpGlobal") }}
      </Button>

      <Button
        v-else
        type="button"
        size="s"
        variant="outline"
        color="danger"
        class="head-action"
        @click="confirming = true"
      >
        {{ t("settings.prompts.delete") }}
      </Button>
    </div>

    <template v-if="loaded">
      <form v-if="tab === 'edit' && !readonly" class="editor-form" @submit.prevent="save">
        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.prompts.description") }}</FieldLabel>
            <SettingTip :text="t('settings.prompts.descriptionTip')" />
          </div>

          <Textarea
            v-model="doc.description"
            size="s"
            rows="2"
            auto-resize
            class="desc-input"
            :placeholder="t('settings.prompts.descriptionPlaceholder')"
          />
        </Field>

        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.prompts.argumentHint") }}</FieldLabel>
            <SettingTip :text="t('settings.prompts.argumentHintTip')" />
          </div>

          <TextFieldRoot
            v-model="doc.argumentHint"
            size="s"
            class="mono"
            placeholder="<file> [focus]"
          />
        </Field>

        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.prompts.markdownBody") }}</FieldLabel>
            <SettingTip :text="t('settings.prompts.markdownBodyTip')" />
          </div>

          <Textarea
            v-model="doc.body"
            size="s"
            class="prompt-source"
            spellcheck="false"
            :invalid="Boolean(invalid)"
          />
        </Field>

        <div class="editor-footer">
          <Button type="button" size="s" variant="outline" :disabled="!dirty" @click="discard">
            {{ t("settings.prompts.discard") }}
          </Button>

          <Button
            type="submit"
            size="s"
            variant="secondary"
            color="accent"
            :disabled="!dirty"
            :loading="saving"
          >
            {{ t("common.save") }}
          </Button>
        </div>

        <div v-if="invalid" class="source-error">
          {{ t("settings.prompts.yamlInvalid") }}
          <pre class="source-reason">{{ invalid }}</pre>
        </div>
      </form>

      <div v-else class="prompt-preview">
        <div class="path-row">
          <span class="path-text">{{ path }}</span>
          <CopyButton class="path-copy" :text="path" :label="t('settings.prompts.copyPath')" />
        </div>

        <div class="preview-body">
          <MarkdownContent :nodes="nodes" />
        </div>
      </div>
    </template>

    <div v-else class="editor-skeleton" aria-hidden="true">
      <Skeleton loading width="100%" height="2.25rem" />
      <Skeleton loading width="100%" height="14rem" />
    </div>

    <Banner
      v-if="readError || state.error.value"
      color="danger"
      size="s"
      dismissible
      @close="clearError"
    >
      {{ readError || state.error.value }}
    </Banner>

    <AlertDialog v-model:open="confirming">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t("settings.prompts.deleteTitle", { name: `/${title}` }) }}
          </AlertDialogTitle>

          <AlertDialogDescription>
            {{ t("settings.prompts.deleteBody", { file: target.path }) }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="remove">
            {{ target.standard ? t("settings.prompts.delete") : t("settings.prompts.deleteForce") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue"

import { errorMessage } from "@client/http.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import type { PromptsState } from "@features/settings/hooks/use-prompts.js"
import {
  deleteTarget,
  parsePromptDocument,
  serializePromptDocument,
} from "@features/settings/lib/prompt-source.js"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"
import MarkdownContent from "@features/transcript-view/components/markdown/MarkdownContent.vue"
import { useMarkdownNodes } from "@features/transcript-view/hooks/use-markdown-nodes.js"
import { useI18n } from "@i18n/index.js"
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
import { Field, FieldLabel } from "@pig/ui/field"
import { Skeleton } from "@pig/ui/skeleton"
import { TabsList, TabsRoot, TabsTrigger } from "@pig/ui/tabs"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Textarea } from "@pig/ui/textarea"

const props = defineProps<{
  state: PromptsState
  path: string
  title: string
  readonly: boolean
  initialTab: "preview" | "edit"
}>()
const emit = defineEmits<{ removed: []; jumpGlobal: [] }>()
const { t } = useI18n()
const tab = ref(props.initialTab)
const doc = ref(parsePromptDocument(""))
const savedRaw = ref("")
const saving = ref(false)
const confirming = ref(false)
const invalid = ref<string>()
const readError = ref<string>()
const loaded = ref(false)
const assembled = computed(() => serializePromptDocument(doc.value))
const baseline = computed(() => serializePromptDocument(parsePromptDocument(savedRaw.value)))
const dirty = computed(() => assembled.value !== baseline.value)
const target = computed(() => deleteTarget(props.path, props.state.view.value?.roots ?? []))
const nodes = useMarkdownNodes({
  text: () => doc.value.body,
  streaming: () => false,
  cacheKey: () => `prompt:${props.path}:${doc.value.body.length}`,
})

watch(assembled, () => (invalid.value = undefined))

onMounted(async () => {
  try {
    const file = await props.state.read(props.path)

    savedRaw.value = file.raw
    doc.value = parsePromptDocument(file.raw)
  } catch (cause) {
    readError.value = errorMessage(cause)
  } finally {
    loaded.value = true
  }
})

function clearError() {
  readError.value = undefined
  props.state.error.value = undefined
}

function discard() {
  doc.value = parsePromptDocument(savedRaw.value)
}

async function save() {
  if (!dirty.value) return
  const raw = assembled.value

  saving.value = true

  try {
    const reason = await props.state.write(props.path, raw)

    invalid.value = reason

    if (reason) return
    savedRaw.value = raw
    tab.value = "preview"
  } catch {
    return
  } finally {
    saving.value = false
  }
}

async function remove() {
  await props.state.remove(props.path).then(
    () => emit("removed"),
    () => undefined,
  )
}
</script>

<style scoped>
.prompt-editor,
.editor-form,
.prompt-preview,
.editor-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.editor-head,
.editor-footer,
.label-row,
.path-row {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.head-action {
  margin-inline-start: auto;
}

.label-row {
  gap: var(--space-2xs);
  color: var(--fg);
  font-size: var(--text-body);
}

.editor-footer {
  justify-content: flex-end;
}

.mono,
.prompt-source,
.path-text {
  font-family: var(--font-mono);
}

.desc-input {
  min-block-size: 4rem;
  max-block-size: 9rem;
}

.prompt-source {
  min-block-size: 18rem;
  line-height: 1.5;
}

.path-text {
  min-inline-size: 0;
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  overflow-wrap: anywhere;
}

.path-row :deep(.path-copy) {
  position: static;
  flex: none;
}

.preview-body {
  padding-block-start: var(--space-xs);
  border-block-start: var(--border-width) solid var(--border-subtle);
}

.source-error {
  margin: 0;
  color: var(--danger-text);
  font-size: var(--text-meta);
}

.source-reason {
  margin: var(--space-2xs) 0 0;
  font-family: var(--font-mono);
  white-space: pre-wrap;
}
</style>
