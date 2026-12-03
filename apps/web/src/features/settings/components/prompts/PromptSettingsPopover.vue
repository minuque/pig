<template>
  <Popover>
    <Tooltip>
      <PopoverTrigger>
        <template #render="{ props: part }">
          <TooltipTrigger v-bind="part">
            <template #render="{ props: trigger }">
              <IconButton
                v-bind="trigger"
                type="button"
                size="m"
                variant="outline"
                color="neutral"
                :aria-label="t('settings.prompts.settingsTitle')"
              >
                <SlidersHorizontalIcon class="size-icon" />
              </IconButton>
            </template>
          </TooltipTrigger>
        </template>
      </PopoverTrigger>

      <TooltipContent>{{ t("settings.prompts.settingsTitle") }}</TooltipContent>
    </Tooltip>

    <PopoverContent align="end" size="s" max-width="360px" class="prompt-settings">
      <div class="settings-section">
        <span class="settings-label">
          {{ t("settings.prompts.customDirs") }}
          <SettingTip :text="t('settings.prompts.customDirsTip')" />
        </span>

        <ul v-if="dirs.length" class="dir-list">
          <li v-for="dir in dirs" :key="dir" class="dir-item">
            <span class="dir-path" :title="dir">{{ dir }}</span>

            <IconButton
              type="button"
              size="s"
              variant="ghost"
              color="neutral"
              :aria-label="t('settings.prompts.removeCustomDir')"
              @click="save(dirs.filter((item) => item !== dir))"
            >
              <XIcon class="size-icon-sm" />
            </IconButton>
          </li>
        </ul>

        <form class="dir-add" @submit.prevent="add">
          <TextFieldRoot
            v-model="draft"
            size="s"
            class="dir-input"
            :placeholder="t('settings.prompts.customDirPlaceholder')"
            :aria-label="t('settings.prompts.customDirPlaceholder')"
          />

          <IconButton
            type="submit"
            size="s"
            variant="outline"
            color="neutral"
            :disabled="!draft.trim() || !config"
            :aria-label="t('settings.prompts.addCustomDir')"
          >
            <PlusIcon class="size-icon-sm" />
          </IconButton>
        </form>
      </div>
    </PopoverContent>
  </Popover>
</template>

<script setup lang="ts">
import { computed, ref } from "vue"

import { PlusIcon, SlidersHorizontalIcon, XIcon } from "@components/icons/index.js"
import SettingTip from "@features/settings/components/SettingTip.vue"
import type { PromptsState } from "@features/settings/hooks/use-prompts.js"
import { useI18n } from "@i18n/index.js"
import { IconButton } from "@pig/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@pig/ui/popover"
import { TextFieldRoot } from "@pig/ui/text-field"
import { Tooltip, TooltipContent, TooltipTrigger } from "@pig/ui/tooltip"

const props = defineProps<{ state: PromptsState }>()
const { t } = useI18n()
const draft = ref("")
const config = computed(() => props.state.view.value)
const dirs = computed(() => config.value?.customDirs ?? [])

function save(customDirs: string[]) {
  return props.state.updateConfig({ customDirs })
}

async function add() {
  const dir = draft.value.trim()

  if (!dir || !config.value) return

  if (!dirs.value.includes(dir)) await save([...dirs.value, dir])
  draft.value = ""
}
</script>

<style scoped>
.prompt-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  min-inline-size: 18rem;
}

.dir-item,
.dir-add {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.settings-label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2xs);
  color: var(--fg);
  font-size: var(--text-body);
}

.dir-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dir-path {
  flex: 1;
  min-inline-size: 0;
  overflow: hidden;
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dir-input {
  flex: 1;
  min-inline-size: 0;
  font-family: var(--font-mono);
}
</style>
