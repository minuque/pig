<template>
  <Dialog v-model:open="open">
    <DialogContent class="new-dialog" align="start">
      <DialogTitle>{{ t("settings.skills.newSkillTitle") }}</DialogTitle>

      <form class="new-form" @submit.prevent="submit">
        <Field :invalid="Boolean(nameError)">
          <FieldLabel>{{ t("settings.skills.name") }}</FieldLabel>

          <TextFieldRoot
            v-model="name"
            size="m"
            class="mono"
            placeholder="my-skill"
            :invalid="Boolean(nameError)"
          />

          <FieldError v-if="nameError" match>{{ nameError }}</FieldError>
        </Field>

        <Field>
          <div class="label-row">
            <FieldLabel>{{ t("settings.skills.whenToUse") }}</FieldLabel>
            <SettingTip :text="t('settings.skills.whenToUseTip')" />
          </div>

          <Textarea v-model="description" size="m" rows="3" auto-resize class="when-input" />
        </Field>

        <p class="form-note">{{ t("settings.skills.writeTo", { path: target }) }}</p>

        <div class="form-footer">
          <DialogClose>
            <template #render="{ props: part }">
              <Button v-bind="part" type="button" size="s" variant="outline">
                {{ t("common.cancel") }}
              </Button>
            </template>
          </DialogClose>

          <Button
            type="submit"
            size="s"
            :disabled="!name || Boolean(nameError) || !description.trim()"
            :loading="busy"
          >
            {{ t("settings.skills.create") }}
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
import type { SkillsState } from "@features/settings/hooks/use-skills.js"
import { isValidSkillName } from "@features/settings/lib/skill-source.js"
import { useI18n } from "@i18n/index.js"
import { Banner } from "@pig/ui/banner"
import { Button } from "@pig/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@pig/ui/dialog"
import { Field, FieldError, FieldLabel } from "@pig/ui/field"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Textarea } from "@pig/ui/textarea"

const props = defineProps<{ state: SkillsState }>()
const open = defineModel<boolean>("open", { required: true })
const emit = defineEmits<{ created: [path: string] }>()
const { t } = useI18n()
const name = ref("")
const description = ref("")
const busy = ref(false)
const createError = ref<string>()
const nameError = computed(() =>
  name.value && !isValidSkillName(name.value) ? t("settings.skills.nameInvalid") : undefined,
)
const target = computed(() => {
  const root = props.state.view.value?.roots[0] ?? ""
  const sep = root.includes("\\") ? "\\" : "/"
  return [root, name.value || "<name>", "SKILL.md"].join(sep)
})

watch(open, (value) => {
  if (!value) return
  name.value = ""
  description.value = ""
  createError.value = undefined
})

async function submit() {
  if (!name.value || nameError.value || !description.value.trim()) return
  busy.value = true

  try {
    const result = await props.state.create(name.value, description.value.trim())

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

.when-input {
  min-block-size: 4.5rem;
  max-block-size: 10rem;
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
