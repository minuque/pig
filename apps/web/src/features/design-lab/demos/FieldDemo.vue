<template>
  <Story title="Field">
    <Variant title="Default">
      <div class="stack">
        <Field>
          <FieldLabel>Display name</FieldLabel>
          <TextFieldRoot v-model="name" placeholder="Anthropic" />
          <FieldDescription>Shown in the sidebar and model selector.</FieldDescription>
        </Field>
      </div>
    </Variant>

    <Variant title="Error">
      <div class="stack">
        <Field invalid>
          <FieldLabel>Base URL</FieldLabel>
          <TextFieldRoot v-model="endpoint" invalid placeholder="https://api.example.com/v1" />
          <FieldError>Enter a valid http:// or https:// endpoint URL.</FieldError>
        </Field>
      </div>
    </Variant>

    <Variant title="Disabled">
      <div class="stack">
        <Field disabled>
          <FieldLabel>Source</FieldLabel>
          <TextFieldRoot model-value="Managed by environment variable" disabled />
          <FieldDescription>Read-only while configured via environment.</FieldDescription>
        </Field>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { ref } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Field, FieldDescription, FieldError, FieldLabel } from "@pig/ui/field"
import { TextFieldRoot } from "@pig/ui/text-field"

const name = ref("")
const endpoint = ref("not-a-url")
</script>

<style scoped>
.stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  max-inline-size: 320px;
}
</style>
