<template>
  <Dialog v-model:open="open">
    <DialogContent class="new-dialog" align="start">
      <DialogTitle>{{ t("settings.prompts.newPromptTitle") }}</DialogTitle>

      <form class="new-form" @submit.prevent="submit">
        <Field :invalid="Boolean(nameError)">
          <FieldLabel>{{ t("settings.prompts.name") }}</FieldLabel>

          <TextFieldRoot
            v-model="name"
            size="m"
            class="mono"
            placeholder="review"
            :invalid="Boolean(nameError)"
          />

          <FieldError v-if="nameError" match>{{ nameError }}</FieldError>
        </Field>

        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.prompts.description") }}</FieldLabel>
            <SettingTip :text="t('settings.prompts.descriptionTip')" />
          </div>

          <Textarea
            v-model="description"
            size="m"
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
            v-model="argumentHint"
            size="m"
            class="mono"
            placeholder="<file> [focus]"
          />
        </Field>

        <p class="form-note">{{ t("settings.prompts.writeTo", { path: target }) }}</p>

        <div class="form-footer">
          <DialogClose>
            <template #render="{ props: part }">
              <Button v-bind="part" type="button" size="s" variant="outline">
                {{ t("common.cancel") }}
              </Button>
            </template>
          </DialogClose>

          <Button type="submit" size="s" :disabled="!name || Boolean(nameError)" :loading="busy">
            {{ t("settings.prompts.create") }}
          </Button>
        </div>

        <Banner v-if="createError" color="danger" variant="surface" size="s">
          {{ createError }}
        </Banner>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue"

import SettingTip from "@features/settings/components/SettingTip.vue"
import type { PromptsState } from "@features/settings/hooks/use-prompts.js"
import { isValidPromptName } from "@features/settings/lib/prompt-source.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@pig/ui/dialog"
import { Field, FieldError, FieldLabel } from "@pig/ui/field"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Textarea } from "@pig/ui/textarea"

const props = defineProps<{ state: PromptsState }>()
const open = defineModel<boolean>("open", { required: true })
const emit = defineEmits<{ created: [path: string] }>()
const { t } = useI18n()
const name = ref("")
const description = ref("")
const argumentHint = ref("")
const busy = ref(false)
const createError = ref<string>()
const nameError = computed(() =>
  name.value && !isValidPromptName(name.value) ? t("settings.prompts.nameInvalid") : undefined,
)
const target = computed(() => {
  const root = props.state.view.value?.roots[0] ?? ""
  const sep = root.includes("\\") ? "\\" : "/"
  return [root, `${name.value || "<name>"}.md`].join(sep)
})

watch(open, (value) => {
  if (!value) return
  name.value = ""
  description.value = ""
  argumentHint.value = ""
  createError.value = undefined
})

async function submit() {
  if (!name.value || nameError.value) return
  busy.value = true
  createError.value = undefined

  try {
    const result = await props.state.create(
      name.value,
      description.value.trim(),
      argumentHint.value.trim(),
    )

    if ("error" in result) createError.value = result.error
    else {
      open.value = false
      emit("created", result.filePath)
    }
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.new-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin-block-start: var(--space-md);
}

.label-row {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
}

.mono,
.form-note {
  font-family: var(--font-mono);
}

.desc-input {
  min-block-size: 4rem;
  max-block-size: 9rem;
}

.form-note {
  margin: 0;
  color: var(--fg-muted);
  font-size: var(--text-meta);
  overflow-wrap: anywhere;
}

.form-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-xs);
}
</style>
