<template>
  <div class="skill-editor">
    <div class="editor-head">
      <TabsRoot v-if="!readonly" v-model="tab">
        <TabsList variant="segmented" size="s" :aria-label="title">
          <TabsTrigger value="preview">{{ t("settings.skills.preview") }}</TabsTrigger>
          <TabsTrigger value="edit">{{ t("settings.skills.edit") }}</TabsTrigger>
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
        {{ t("settings.skills.jumpGlobal") }}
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
        {{ t("settings.skills.delete") }}
      </Button>
    </div>

    <template v-if="loaded">
      <form v-if="tab === 'edit' && !readonly" class="editor-form" @submit.prevent="save">
        <Field>
          <FieldLabel>{{ t("settings.skills.name") }}</FieldLabel>
          <TextFieldRoot v-model="doc.name" size="s" class="mono" placeholder="my-skill" />
        </Field>

        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.skills.whenToUse") }}</FieldLabel>
            <SettingTip :text="t('settings.skills.whenToUseTip')" />
          </div>

          <Textarea
            v-model="doc.description"
            size="s"
            rows="2"
            auto-resize
            class="when-input"
            :invalid="check.error === 'description'"
          />
        </Field>

        <div class="switch-row">
          <span class="label-row">
            {{ t("settings.skills.disableModelInvocation") }}
            <SettingTip :text="t('settings.skills.manualOnlyTip')" />
          </span>

          <Switch
            v-model="doc.disableModelInvocation"
            size="s"
            :aria-label="t('settings.skills.disableModelInvocation')"
          />
        </div>

        <Field>
          <FieldLabel>{{ t("settings.skills.markdownBody") }}</FieldLabel>

          <Textarea
            v-model="doc.body"
            size="s"
            class="skill-source"
            spellcheck="false"
            :invalid="Boolean(invalid)"
          />
        </Field>

        <div class="editor-footer">
          <Button type="button" size="s" variant="outline" :disabled="!dirty" @click="discard">
            {{ t("settings.skills.discard") }}
          </Button>

          <Button
            type="submit"
            size="s"
            variant="secondary"
            color="accent"
            :disabled="!dirty || Boolean(check.error)"
            :loading="saving"
          >
            {{ t("common.save") }}
          </Button>
        </div>

        <p v-if="check.error" class="source-error">{{ t(errorKey) }}</p>

        <div v-else-if="invalid" class="source-error">
          {{ t("settings.skills.yamlInvalid") }}
          <pre class="source-reason">{{ invalid }}</pre>
        </div>

        <p v-else-if="check.warning" class="source-warning">
          {{ t("settings.skills.nameWarning") }}
        </p>
      </form>

      <SkillPreview v-else :state="state" :path="path" :body="doc.body" :files="files" />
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
            {{ t("settings.skills.deleteTitle", { name: title }) }}
          </AlertDialogTitle>

          <AlertDialogDescription>
            {{ t("settings.skills.deleteBody", { dir: target.path }) }}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>

          <AlertDialogAction color="danger" @click="remove">
            {{ target.standard ? t("settings.skills.delete") : t("settings.skills.deleteForce") }}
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
import SkillPreview from "@features/settings/components/skills/SkillPreview.vue"
import type { SkillsState } from "@features/settings/hooks/use-skills.js"
import {
  checkSkillSource,
  deleteTarget,
  parseSkillDocument,
  serializeSkillDocument,
} from "@features/settings/lib/skill-source.js"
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
import { Switch } from "@pig/ui/switch"
import { TabsList, TabsRoot, TabsTrigger } from "@pig/ui/tabs"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Textarea } from "@pig/ui/textarea"

const props = defineProps<{
  state: SkillsState
  path: string
  title: string
  readonly: boolean
  initialTab: "preview" | "edit"
}>()
const emit = defineEmits<{ removed: []; jumpGlobal: [] }>()
const { t } = useI18n()
const tab = ref(props.initialTab)
const doc = ref(parseSkillDocument(""))
const savedRaw = ref("")
const files = ref<string[]>([])
const saving = ref(false)
const confirming = ref(false)
const invalid = ref<string>()
const readError = ref<string>()
const loaded = ref(false)
const assembled = computed(() => serializeSkillDocument(doc.value))
const baseline = computed(() => serializeSkillDocument(parseSkillDocument(savedRaw.value)))
const dirty = computed(() => assembled.value !== baseline.value)
const check = computed(() => checkSkillSource(assembled.value))
const errorKey = computed(() =>
  check.value.error === "frontmatter"
    ? "settings.skills.frontmatterMissing"
    : "settings.skills.descriptionMissing",
)
const target = computed(() => deleteTarget(props.path, props.state.view.value?.roots ?? []))

watch(assembled, () => (invalid.value = undefined))

onMounted(async () => {
  try {
    const file = await props.state.read(props.path)

    savedRaw.value = file.raw
    doc.value = parseSkillDocument(file.raw)
    files.value = file.files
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
  doc.value = parseSkillDocument(savedRaw.value)
}

async function save() {
  if (!dirty.value || check.value.error) return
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
.skill-editor,
.editor-form,
.editor-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.editor-head,
.editor-footer,
.switch-row,
.label-row {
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

.switch-row {
  justify-content: space-between;
}

.editor-footer {
  justify-content: flex-end;
}

.mono,
.skill-source {
  font-family: var(--font-mono);
}

.when-input {
  min-block-size: 4.5rem;
  max-block-size: 10rem;
}

.skill-source {
  min-block-size: 18rem;
  line-height: 1.5;
}

.source-error,
.source-warning {
  margin: 0;
  font-size: var(--text-meta);
}

.source-error {
  color: var(--danger-text);
}

.source-reason {
  margin: var(--space-2xs) 0 0;
  font-family: var(--font-mono);
  white-space: pre-wrap;
}

.source-warning {
  color: var(--warning-text);
}
</style>
