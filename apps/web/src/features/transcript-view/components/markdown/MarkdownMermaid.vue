<template>
  <div class="diagram" :data-view="view" :style="reservedStyle">
    <ControlBackdrop v-if="!drawn" class="diagram-actions">
      <CopyButton :text="source" :label="t('transcript.copyCode')" />
    </ControlBackdrop>

    <!-- 外部：pele 对隐藏容器会推迟绘制 -->
    <div
      ref="host"
      class="diagram-canvas mermaid-diagram"
      :data-zoomable="drawn || undefined"
      @click="openPreview"
    />

    <div v-if="view === 'source'" class="diagram-source">{{ source }}</div>

    <MermaidPreview
      v-if="preview"
      v-model:open="previewOpen"
      :svg="preview.svg"
      :width="preview.width"
      :height="preview.height"
      :type="preview.type"
      :source="source"
      :title="previewTitle"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue"
import type { Mounted, RenderResult } from "pele/lazy"
import { useI18n } from "@i18n/index.js"
import ControlBackdrop from "@features/transcript-view/components/ControlBackdrop.vue"
import CopyButton from "@features/transcript-view/components/CopyButton.vue"
import { headingBefore } from "@features/transcript-view/lib/nearest-heading.js"
import {
  cachedDiagram,
  cachedDiagramHeight,
  estimateDiagramHeight,
  loadDiagramType,
  loadPele,
  settledSource,
  storeDiagram,
  storeDiagramHeight,
} from "@features/transcript-view/lib/mermaid-runtime.js"

const MermaidPreview = defineAsyncComponent(
  () => import("@features/transcript-view/components/markdown/MermaidPreview.vue"),
)

const props = defineProps<{ source: string; live?: boolean }>()
const { t } = useI18n()
const host = useTemplateRef("host")
const mounted = shallowRef<Mounted | null>(null)
const previewOpen = ref(false)
const preview = shallowRef<RenderResult | null>(null)
const previewTitle = ref("")
const drawn = ref(false)
const pasted = shallowRef<RenderResult | null>(null)
const view = computed(() => (drawn.value ? "diagram" : "source"))
const settled = computed(() => settledSource(props.source, Boolean(props.live)))
const reservedStyle = computed(() => {
  if (drawn.value) return undefined
  const key = settled.value || props.source.trim()

  if (!key) return undefined
  const height = cachedDiagramHeight(key) ?? estimateDiagramHeight(key)
  return { minBlockSize: `${height}px` }
})
let renderedSource = ""

function applyCached(source: string, live: boolean): boolean {
  const text = settledSource(source, live)

  if (!text || live || mounted.value || !host.value) return false
  const hit = cachedDiagram(text)

  if (!hit) return false
  host.value.innerHTML = hit.svg
  pasted.value = hit
  drawn.value = true
  return true
}

async function draw(source: string, live: boolean) {
  const text = settledSource(source, live)

  if (!text || text === mounted.value?.source) return

  if (applyCached(source, live)) return

  const pele = await loadPele()
  const type = pele.detectType(text)

  if (!type || !(await loadDiagramType(pele, type)) || !host.value) return

  try {
    pele.parse(text)
  } catch {
    return
  }

  renderedSource = text

  if (mounted.value) mounted.value.update(text)
  else
    mounted.value = pele.mount(host.value, text, {
      links: false,
      images: false,
      zoom: false,
      autoDirection: false,
      onRender: (result) => {
        drawn.value = true

        if (!props.live) {
          storeDiagram(renderedSource, result)
          const height = host.value?.offsetHeight || Math.round(result.height)

          if (height > 0) storeDiagramHeight(renderedSource, height)
        }
      },
    })
}

let queue = Promise.resolve()

watch(
  [() => props.source, () => props.live],
  ([source, live]) => {
    if (applyCached(source, Boolean(live))) return
    queue = queue.then(() => draw(source, Boolean(live))).catch(() => undefined)
  },
  {
    immediate: true,
    flush: "post",
  },
)

function openPreview() {
  preview.value = mounted.value?.result ?? pasted.value
  previewTitle.value = headingBefore(host.value) ?? "Mermaid"
  previewOpen.value = preview.value !== null
}

onBeforeUnmount(() => mounted.value?.destroy())
</script>

<style scoped>
.diagram {
  position: relative;
  min-width: 0;
}

.diagram .diagram-actions {
  position: absolute;
  z-index: var(--z-raise);
  top: 0;
  inset-inline-end: 0;
  opacity: 0;
}

.diagram:hover .diagram-actions,
.diagram:focus-within .diagram-actions {
  opacity: 1;
}

.diagram-canvas {
  display: flex;
  justify-content: center;
  overflow-x: auto;
}

.diagram-canvas[data-zoomable] {
  cursor: zoom-in;
}
</style>
