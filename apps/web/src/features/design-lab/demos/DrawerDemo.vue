<template>
  <Story title="Drawer">
    <Variant title="Right sheet (backdrop)">
      <Drawer side="right">
        <DrawerTrigger>
          <template #render="{ props: part }">
            <Button v-bind="part" variant="secondary">Open right drawer</Button>
          </template>
        </DrawerTrigger>

        <DrawerContent backdrop>
          <div class="drawer-sheet">
            <header class="sheet-head">
              <div>
                <DrawerTitle class="sheet-title">Session details</DrawerTitle>
                <DrawerDescription class="sheet-desc">
                  Slides in from the right edge with backdrop overlay.
                </DrawerDescription>
              </div>

              <DrawerClose>
                <template #render="{ props: part }">
                  <IconButton
                    v-bind="part"
                    size="s"
                    variant="ghost"
                    color="neutral"
                    aria-label="Close drawer"
                  >
                    <XIcon class="size-icon-sm" />
                  </IconButton>
                </template>
              </DrawerClose>
            </header>

            <p class="sheet-body">
              Drawer uses a non-scoped sheet wrapper inside DrawerContent because the drawer portals
              to body.
            </p>

            <footer class="sheet-foot">
              <DrawerClose>
                <template #render="{ props: part }">
                  <Button v-bind="part" size="s" variant="outline">Cancel</Button>
                </template>
              </DrawerClose>

              <DrawerClose>
                <template #render="{ props: part }">
                  <Button v-bind="part" size="s">Done</Button>
                </template>
              </DrawerClose>
            </footer>
          </div>
        </DrawerContent>
      </Drawer>
    </Variant>

    <Variant title="Left drawer">
      <Drawer side="left">
        <DrawerTrigger>
          <template #render="{ props: part }">
            <Button v-bind="part" variant="secondary">Open left drawer</Button>
          </template>
        </DrawerTrigger>

        <DrawerContent backdrop>
          <div class="drawer-sheet">
            <header class="sheet-head">
              <div>
                <DrawerTitle class="sheet-title">Navigation rail</DrawerTitle>
                <DrawerDescription class="sheet-desc">
                  Slides in from the left edge on compact viewports.
                </DrawerDescription>
              </div>

              <DrawerClose>
                <template #render="{ props: part }">
                  <IconButton
                    v-bind="part"
                    size="s"
                    variant="ghost"
                    color="neutral"
                    aria-label="Close drawer"
                  >
                    <XIcon class="size-icon-sm" />
                  </IconButton>
                </template>
              </DrawerClose>
            </header>

            <p class="sheet-body">Compact navigation links or session list live here.</p>
          </div>
        </DrawerContent>
      </Drawer>
    </Variant>

    <Variant title="Without backdrop">
      <Drawer side="right">
        <DrawerTrigger>
          <template #render="{ props: part }">
            <Button v-bind="part" variant="secondary">Open non-dimmed sheet</Button>
          </template>
        </DrawerTrigger>

        <DrawerContent :backdrop="false">
          <div class="drawer-sheet is-bordered">
            <header class="sheet-head">
              <div>
                <DrawerTitle class="sheet-title">Inspector sheet</DrawerTitle>
                <DrawerDescription class="sheet-desc">
                  Keeps the parent dialog readable underneath without stacking backdrops.
                </DrawerDescription>
              </div>

              <DrawerClose>
                <template #render="{ props: part }">
                  <IconButton
                    v-bind="part"
                    size="s"
                    variant="ghost"
                    color="neutral"
                    aria-label="Close drawer"
                  >
                    <XIcon class="size-icon-sm" />
                  </IconButton>
                </template>
              </DrawerClose>
            </header>

            <p class="sheet-body">Used by archived session details inside Settings.</p>
          </div>
        </DrawerContent>
      </Drawer>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import { XIcon } from "@components/icons/index.js"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Button, IconButton } from "@pig/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@pig/ui/drawer"
</script>

<style scoped>
.drawer-sheet {
  display: flex;
  flex: 1;
  min-block-size: 0;
  flex-direction: column;
  gap: var(--space-md);
  inline-size: min(24rem, 100vw);
  padding: var(--space-lg);
}

.drawer-sheet.is-bordered {
  border-inline-start: var(--border-width) solid var(--border);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-sm);
}

.sheet-title {
  margin: 0;
  color: var(--fg);
  font-size: var(--text-title);
  font-weight: var(--font-weight-semibold);
}

.sheet-desc,
.sheet-body {
  margin: 0;
  color: var(--fg-secondary);
  font-size: var(--text-body);
}

.sheet-desc {
  margin-block-start: var(--space-2xs);
  color: var(--fg-muted);
  font-size: var(--text-meta);
}

.sheet-foot {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-xs);
  margin-block-start: auto;
  padding-block-start: var(--space-md);
  border-block-start: var(--border-width) solid var(--border-subtle);
}
</style>
