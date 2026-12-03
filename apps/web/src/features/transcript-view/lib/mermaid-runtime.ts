import type { DiagramType, RenderResult } from "pele/lazy"

type Pele = typeof import("pele/lazy")

let peleLoad: Promise<Pele> | null = null
const typeLoads = new Map<DiagramType, Promise<boolean>>()

export function loadPele(): Promise<Pele> {
  peleLoad ??= import("pele/lazy")
  return peleLoad
}

export function prefetchPele(): void {
  void loadPele().catch(() => undefined)
}

export async function loadDiagramType(pele: Pele, type: DiagramType): Promise<boolean> {
  let load = typeLoads.get(type)

  if (!load) {
    load = pele.load(type)
    typeLoads.set(type, load)
  }

  return await load
}

export function settledSource(source: string, live: boolean): string {
  const text = live ? source.slice(0, source.lastIndexOf("\n") + 1) : source
  return text.trim()
}

const MAX_RENDERED = 24
const MAX_RENDERED_BYTES = 4 * 1024 * 1024
const rendered = new Map<string, { result: RenderResult; bytes: number }>()
let renderedBytes = 0
const renderKey = (source: string) =>
  `${document.documentElement.classList.contains("dark") ? "dark" : "light"}:${source}`

function resultBytes(result: RenderResult): number {
  const svg =
    typeof result === "object" && result !== null && "svg" in result ? result.svg : undefined
  return typeof svg === "string" ? Math.max(512, svg.length * 2) : 4096
}

export function cachedDiagram(source: string): RenderResult | undefined {
  const key = renderKey(source)
  const hit = rendered.get(key)

  if (hit) {
    rendered.delete(key)
    rendered.set(key, hit)
  }

  return hit?.result
}

export function storeDiagram(source: string, result: RenderResult) {
  const key = renderKey(source)
  const prev = rendered.get(key)

  if (prev) {
    renderedBytes -= prev.bytes
    rendered.delete(key)
  }

  const bytes = resultBytes(result)

  if (bytes > MAX_RENDERED_BYTES) return
  rendered.set(key, { result, bytes })
  renderedBytes += bytes

  while (rendered.size > MAX_RENDERED || renderedBytes > MAX_RENDERED_BYTES) {
    const oldestKey = rendered.keys().next().value

    if (oldestKey === undefined) break
    const oldest = rendered.get(oldestKey)

    if (oldest) renderedBytes -= oldest.bytes
    rendered.delete(oldestKey)
  }
}

const MAX_HEIGHTS = 120
const heightCache = new Map<string, number>()

export function cachedDiagramHeight(source: string): number | undefined {
  const hit = heightCache.get(source)

  if (hit !== undefined) {
    heightCache.delete(source)
    heightCache.set(source, hit)
  }

  return hit
}

export function storeDiagramHeight(source: string, height: number): void {
  if (!(height > 0)) return
  heightCache.delete(source)
  heightCache.set(source, height)

  while (heightCache.size > MAX_HEIGHTS) {
    const oldest = heightCache.keys().next().value

    if (oldest === undefined) break
    heightCache.delete(oldest)
  }
}

export function estimateDiagramHeight(source: string): number {
  const trimmed = source.trim()
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim().length > 0)
  const first = lines[0] ?? ""

  if (
    /^(?:flowchart|graph)\s+(?:LR|RL)\b/i.test(first) &&
    lines.length <= 5 &&
    !/\bsubgraph\b/i.test(trimmed)
  )
    return 64
  return 160
}
