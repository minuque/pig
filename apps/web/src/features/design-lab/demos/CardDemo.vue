<template>
  <Story title="Card">
    <Variant title="变体">
      <div class="grid">
        <figure v-for="variant in VARIANTS" :key="variant" class="cell">
          <Card :variant="variant" size="s">
            <p class="card-title">标题</p>
            <p class="card-text">卡片正文，说明这个分组的用途。</p>
          </Card>

          <figcaption>{{ variant }}</figcaption>
        </figure>
      </div>
    </Variant>

    <Variant title="尺寸（内边距随档位变）">
      <div class="grid">
        <figure v-for="size in SIZES" :key="size" class="cell">
          <Card :size="size">
            <p class="card-title">标题</p>
            <p class="card-text">卡片正文，说明这个分组的用途。</p>
          </Card>

          <figcaption>{{ size }}</figcaption>
        </figure>
      </div>
    </Variant>

    <Variant title="业务里的用法">
      <div class="grid is-wide">
        <figure class="cell">
          <CardList>
            <CardRow v-for="row in ROWS" :key="row" class="row">
              <span>{{ row }}</span>
              <Switch :model-value="true" size="s" />
            </CardRow>
          </CardList>

          <figcaption>设置分组：CardList + CardRow，行线内缩</figcaption>
        </figure>

        <figure class="cell">
          <CardList>
            <CardRow v-for="row in PROVIDERS" :key="row" interactive type="button" class="list-row">
              <template #render="{ props: part }">
                <button v-bind="part">
                  {{ row }}
                  <ChevronRightIcon class="size-icon" />
                </button>
              </template>
            </CardRow>
          </CardList>

          <figcaption>可点列表：CardRow interactive，行线贴边，悬停铺底</figcaption>
        </figure>

        <figure class="cell">
          <CodeCard>
            <pre class="code">
pnpm check:touched
pnpm test:electron</pre>
          </CodeCard>

          <figcaption>代码卡：CodeCard，内边距交给内容</figcaption>
        </figure>

        <figure class="cell">
          <TableRoot variant="surface" size="s">
            <TableHeader>
              <TableRow>
                <TableCell kind="column-header">变量</TableCell>
                <TableCell kind="column-header">用途</TableCell>
              </TableRow>
            </TableHeader>

            <TableBody>
              <TableRow>
                <TableCell>--border</TableCell>
                <TableCell>卡片外环</TableCell>
              </TableRow>

              <TableRow>
                <TableCell>--radius-card</TableCell>
                <TableCell>卡片圆角</TableCell>
              </TableRow>
            </TableBody>
          </TableRoot>

          <figcaption>surface 表格：与卡片同一组变量</figcaption>
        </figure>
        <figure class="cell">
          <CardList>
            <CardRow v-for="row in ROWS" :key="row" bleed interactive>
              <div class="bleed-inner">
                <span>{{ row }}</span>
                <ChevronRightIcon class="size-icon-sm" />
              </div>
            </CardRow>
          </CardList>

          <figcaption>贴边行：CardRow bleed，无侧边留白</figcaption>
        </figure>
      </div>
    </Variant>
  </Story>
</template>

<script setup lang="ts">
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { Card, CardList, CardRow } from "@pig/ui/card"
import { Switch } from "@pig/ui/switch"
import { TableBody, TableCell, TableHeader, TableRoot, TableRow } from "@pig/ui/table"
import { ChevronRightIcon } from "@components/icons/index.js"
import CodeCard from "@features/transcript-view/components/CodeCard.vue"

const VARIANTS = ["surface", "ghost"] as const
const SIZES = ["s", "m"] as const
const ROWS = ["发送后自动滚动", "完成时播放提示音", "显示思考过程"]
const PROVIDERS = ["Anthropic", "DeepSeek", "OpenAI"]
</script>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--space-md);
}

.grid.is-wide {
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
}

.cell {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
  margin: 0;
}

.cell figcaption {
  color: var(--fg-secondary);
  font-family: var(--font-mono);
  font-size: var(--text-meta);
}

.card-title,
.card-text {
  margin: 0;
}

.card-title {
  font-weight: var(--font-weight-medium);
}

.card-text {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: calc(var(--control-lg) + var(--space-md));
}

.bleed-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: calc(var(--control-lg) + var(--space-sm));
  padding-inline: var(--card-padding);
}

.list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding-block: var(--space-sm);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.code {
  margin: 0;
  padding: var(--space-sm) var(--space-md);
  font-family: var(--font-mono);
  font-size: var(--text-code);
}
</style>
