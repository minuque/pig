<template>
  <Card size="s" class="scope-toolbar" role="toolbar" :aria-label="label">
    <TextFieldRoot
      :model-value="query"
      size="m"
      class="scope-search"
      :placeholder="placeholder ?? t('settings.scope.search')"
      :aria-label="placeholder ?? t('settings.scope.search')"
      @update:model-value="emit('update:query', String($event))"
    >
      <TextFieldSlot>
        <SearchIcon class="size-icon" />
      </TextFieldSlot>
    </TextFieldRoot>

    <DropdownMenu v-if="workspace" :modal="false">
      <DropdownMenuTrigger>
        <template #render="{ props: trigger }">
          <Button
            v-bind="trigger"
            type="button"
            size="m"
            variant="outline"
            class="scope-trigger"
            :data-filtered="scope !== 'global' ? '' : undefined"
            :aria-label="t('settings.scope.label')"
          >
            <FunnelIcon class="size-icon" />
            {{ scope === "global" ? t("settings.scope.global") : workspaceName }}
          </Button>
        </template>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" :side-offset="6">
        <DropdownMenuRadioGroup
          :model-value="scope"
          @update:model-value="emit('update:scope', String($event))"
        >
          <DropdownMenuRadioItem value="global" close-on-select>
            {{ t("settings.scope.global") }}
          </DropdownMenuRadioItem>

          <DropdownMenuRadioItem :value="workspace" :title="workspace" close-on-select>
            {{ workspaceName }}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <slot name="actions" />

    <Button v-if="addLabel" type="button" size="m" variant="outline" @click="emit('add')">
      <PlusIcon class="size-icon" />
      {{ addLabel }}
    </Button>
  </Card>
</template>

<script setup lang="ts">
import { computed } from "vue"
import { FunnelIcon } from "@lucide/vue"
import { PlusIcon, SearchIcon } from "@components/icons/index.js"
import { useI18n } from "@i18n/index.js"
import { Button } from "@pig/ui/button"
import { Card } from "@pig/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@pig/ui/dropdown-menu"
import { TextFieldRoot, TextFieldSlot } from "@pig/ui/text-field"

const props = defineProps<{
  label: string
  addLabel?: string | undefined
  placeholder?: string | undefined
  scope?: string | undefined
  workspace?: string | undefined
  query: string
}>()
const emit = defineEmits<{
  "update:scope": [scope: string]
  "update:query": [query: string]
  add: []
}>()
const { t } = useI18n()
const workspaceName = computed(() => props.workspace?.split(/[\\/]/).filter(Boolean).pop() ?? "")
</script>

<style scoped>
.scope-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.scope-search {
  flex: 1;
  min-width: 0;
}

.scope-trigger {
  color: var(--fg-secondary);
}

.scope-trigger[data-filtered] {
  background-color: var(--bg-selected);
  color: var(--fg);
}
</style>
