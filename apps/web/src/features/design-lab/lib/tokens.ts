import { nextTick, onMounted, ref, watch } from "vue"
import uiTokensCss from "@pig/ui/styles/tokens.css?raw"
import appTokensCss from "@style/tokens.css?raw"
import { useColorScheme } from "@features/theme/index.js"
import type { Label } from "@features/design-lab/lib/nav.js"

export type Layer = "primitive" | "semantic" | "component"

export type Token = { name: string; value: string; layer: Layer; group: string }

export type Kind =
  | "fill"
  | "fg"
  | "border"
  | "paint"
  | "text"
  | "leading"
  | "tracking"
  | "font"
  | "space"
  | "radius"
  | "shadow"
  | "size"
  | "width"
  | "opacity"
  | "duration"
  | "ease"
  | "filter"
  | "layer"
  | "none"

export type Category = { id: string; title: Label; match: (token: Token) => boolean }

const COLOR_GROUPS = new Set(["表面", "前景", "边与分割", "交互", "状态", "色调"])
const inGroups =
  (...groups: string[]) =>
  (token: Token) =>
    token.layer === "semantic" && groups.includes(token.group)
export const CATEGORIES: Category[] = [
  {
    id: "colors",
    title: { zh: "颜色", en: "Colors" },
    match: (token) =>
      token.layer === "primitive" || (token.layer === "semantic" && COLOR_GROUPS.has(token.group)),
  },
  { id: "typography", title: { zh: "字体排印", en: "Typography" }, match: inGroups("字") },
  { id: "radius", title: { zh: "圆角", en: "Radius" }, match: inGroups("圆角") },
  { id: "shadows", title: { zh: "阴影", en: "Shadows" }, match: inGroups("阴影") },
  { id: "spacing", title: { zh: "间距", en: "Spacing" }, match: inGroups("间距") },
  { id: "motion", title: { zh: "动效", en: "Motion" }, match: inGroups("动效") },
  {
    id: "sizes",
    title: { zh: "尺寸与布局", en: "Size & layout" },
    match: inGroups("图标与控件高", "布局"),
  },
  { id: "layers", title: { zh: "层级", en: "Layers" }, match: inGroups("层级") },
  {
    id: "components",
    title: { zh: "组件层", en: "Components" },
    match: (token) => token.layer === "component",
  },
]
const GROUP_EN: Record<string, string> = {
  原色阶: "Primitives",
  表面: "Surface",
  前景: "Foreground",
  边与分割: "Border & separator",
  交互: "Interaction",
  状态: "Status",
  字: "Type",
  间距: "Spacing",
  圆角: "Radius",
  阴影: "Shadow",
  动效: "Motion",
  图标与控件高: "Icon & control height",
  布局: "Layout",
  层级: "Layers",
  色调: "Tone",
}

export function groupTitle(group: string): Label {
  return { zh: group, en: GROUP_EN[group] ?? group }
}

const KNOB = /^--(contrast-.*|.*-base|ink-dark)$/
const PLACES = placed(`${uiTokensCss}\n${appTokensCss}`)

function placed(css: string): Omit<Token, "value">[] {
  const blocks = css.match(/:root(?:\s*,\s*\[data-tone[^\]]*\])?\s*\{[^}]*\}/g) ?? []
  const seen = new Map<string, Omit<Token, "value">>()

  for (const block of blocks) {
    const isToneBlock = block.startsWith(":root,")
    let layer: Layer = "semantic"
    let group = isToneBlock ? "色调" : ""

    for (const line of block.split("\n")) {
      const header = /\/\*\s*(=+|-+)\s*([^：:-]+?)[：:\s-]/.exec(line)
      const name = /^\s*(--[\w-]+)\s*:/.exec(line)?.[1]

      if (header?.[1]!.startsWith("=")) {
        const title = header[2]!.trim()
        layer = title === "原色阶" ? "primitive" : title === "组件层" ? "component" : "semantic"
        group = layer === "primitive" ? "原色阶" : group
      } else if (header) group = header[2]!.trim()
      else if (name && !KNOB.test(name) && !seen.has(name)) {
        const prefix = name.split("-")[2] ?? name
        seen.set(name, { name, layer, group: layer === "component" ? prefix : group })
      }
    }
  }

  return sharedPrefixGroups([...seen.values()])
}

function sharedPrefixGroups(places: Omit<Token, "value">[]): Omit<Token, "value">[] {
  const members = new Map<string, Omit<Token, "value">[]>()

  for (const place of places)
    if (place.layer === "component")
      members.set(place.group, [...(members.get(place.group) ?? []), place])

  for (const [group, list] of members) {
    if (list.length < 2) continue
    const parts = list.map((place) => place.name.slice(2).split("-"))
    let depth = 1

    while (
      parts.every((segments) => segments.length > depth + 1 && segments[depth] === parts[0]![depth])
    )
      depth += 1

    const shared = parts[0]!.slice(0, depth).join("-")

    if (shared !== group) for (const place of list) place.group = shared
  }

  return places
}

const LENGTH = /^-?[\d.]+(px|rem|em|%|ch|vh|vw)$/

export function kindOf(token: Token): Kind {
  const { name, value } = token

  if (/line-height$|--text-[a-z]+-line$/.test(name)) return "leading"

  if (name.endsWith("--letter-spacing")) return "tracking"

  if (/^--text-[a-z]+$/.test(name)) return "text"

  if (name.startsWith("--font-")) return "font"

  if (name === "--spacing" || name.startsWith("--space-") || /-(gap|inline)$/.test(name))
    return "space"

  if (/^--radius-|-radius$/.test(name)) return "radius"

  if (/shadow|separator|focus-ring|elevation|highlight|pressed|track-ring/.test(name))
    return "shadow"

  if (/^--(border-width|icon-stroke)$|-border-width$/.test(name)) return "width"

  if (
    /^--(icon|control)-/.test(name) ||
    LENGTH.test(value) ||
    /-(inset|width|height|reserve|peek|max)$/.test(name)
  )
    return "size"

  if (/opacity/.test(name)) return "opacity"

  if (name.startsWith("--z-")) return "layer"

  if (name.startsWith("--duration-") || /^\d+m?s$/.test(value)) return "duration"

  if (/^(cubic-bezier|linear)\(/.test(value)) return "ease"

  if (/filter$/.test(name) || /blur\(/.test(value)) return "filter"

  if (/gradient\(|url\(/.test(value)) return "paint"

  if (/^--(fg|link)/.test(name) || /-(text|fg|fg-muted)$/.test(name) || name === "--tone-on-solid")
    return "fg"

  if (/^--border|-(border|ring)$/.test(name)) return "border"
  return CSS.supports("color", value) ? "fill" : "none"
}

function linearPath(value: string): string | null {
  const match = /^linear\(\s*(.+)\s*\)$/s.exec(value)

  if (!match) return null

  const entries: { v: number; t: number | undefined }[] = []

  for (const part of match[1]!.split(",")) {
    const tokens = part.trim().split(/\s+/)
    const v = Number(tokens[0])

    if (!Number.isFinite(v)) continue

    const percents = tokens
      .slice(1)
      .filter((token) => token.endsWith("%"))
      .map((token) => parseFloat(token) / 100)
      .filter((n) => Number.isFinite(n))

    if (percents.length === 0) entries.push({ v, t: undefined })
    else for (const t of percents) entries.push({ v, t })
  }

  if (entries.length < 2) return null

  if (entries[0]!.t === undefined) entries[0]!.t = 0

  if (entries[entries.length - 1]!.t === undefined) entries[entries.length - 1]!.t = 1

  let prevIndex = 0

  for (let i = 1; i < entries.length; i += 1) {
    if (entries[i]!.t === undefined) continue
    const gap = i - prevIndex
    const startT = entries[prevIndex]!.t!
    const spanT = entries[i]!.t! - startT

    for (let k = 1; k < gap; k += 1) entries[prevIndex + k]!.t = startT + (spanT * k) / gap
    prevIndex = i
  }

  const coords = entries.map(
    ({ t, v }) => `${(4 + (t ?? 0) * 40).toFixed(1)} ${(24 - v * 20).toFixed(1)}`,
  )

  return `M ${coords[0]} L ${coords.slice(1).join(" L ")}`
}

export function easePath(value: string): string {
  const linear = linearPath(value)

  if (linear) return linear

  const match = /cubic-bezier\(\s*([\d.-]+),\s*([\d.-]+),\s*([\d.-]+),\s*([\d.-]+)\s*\)/.exec(value)

  if (!match) return "M4 24 C 16 24, 28 4, 44 4"

  const [x1, y1, x2, y2] = match.slice(1).map(Number) as [number, number, number, number]
  const x = (n: number) => (4 + n * 40).toFixed(1)
  const y = (n: number) => (24 - n * 20).toFixed(1)
  return `M4 24 C ${x(x1)} ${y(y1)} ${x(x2)} ${y(y2)} 44 4`
}

export function durationPercent(value: string): number {
  const trimmed = value.trim()
  const ms = trimmed.endsWith("ms")
    ? parseFloat(trimmed)
    : trimmed.endsWith("s")
      ? parseFloat(trimmed) * 1000
      : 0

  if (!Number.isFinite(ms) || ms <= 0) return 12
  return Math.min(100, Math.max(12, Math.round((ms / 900) * 100)))
}

export function useTokens() {
  const { isDark } = useColorScheme()
  const tokens = ref<Token[]>([])

  function read() {
    const style = getComputedStyle(document.documentElement)
    tokens.value = PLACES.map((place) => ({
      ...place,
      value: style.getPropertyValue(place.name).trim(),
    })).filter((token) => token.value !== "")
  }

  onMounted(read)
  watch(isDark, () => nextTick(read))
  return tokens
}
