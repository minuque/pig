export const FRONTMATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
const KEY_LINE = /^([A-Za-z0-9_-]+):[ \t]*(.*)$/
const PLAIN_SAFE = /^[^\s>|'"&*!%@`{}[\]#?:,-][^\n]*$/
const RESERVED = /^(?:true|false|yes|no|on|off|null|~|[-+]?[\d.]+(?:e[-+]?\d+)?)$/i

export function samePath(a: string, b: string): boolean {
  const norm = (path: string) => path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()
  return norm(a) === norm(b)
}

export function stripFrontmatter(raw: string): string {
  return raw.replace(FRONTMATTER, "").replace(/^\s*\n/, "")
}

function dedent(lines: string[]): string[] {
  const indent = Math.min(
    ...lines.filter((line) => line.trim()).map((line) => /^\s*/.exec(line)?.[0].length ?? 0),
  )
  return lines.map((line) => line.slice(Number.isFinite(indent) ? indent : 0))
}

function blockScalar(style: string, lines: string[]): string {
  const text = dedent(lines)

  if (style.startsWith("|")) return text.join("\n").trimEnd()
  return text
    .join("\n")
    .split(/\n\s*\n/)
    .map((part) => part.split("\n").join(" ").trim())
    .join("\n")
    .trim()
}

export function scalarValue(value: string, rest: string[]): string {
  if (/^[>|][-+]?\d*$/.test(value)) return blockScalar(value, rest)
  const text = [value, ...rest.map((line) => line.trim())].filter(Boolean).join(" ")

  if (text.startsWith('"')) {
    try {
      return String(JSON.parse(text))
    } catch {
      return text.replace(/^"|"$/g, "")
    }
  }

  if (text.startsWith("'")) return text.replace(/^'|'$/g, "").replaceAll("''", "'")
  return text
}

export function yamlScalar(value: string): string {
  return PLAIN_SAFE.test(value) && !/: | #|\s$/.test(value) && !RESERVED.test(value)
    ? value
    : JSON.stringify(value)
}

export interface ParsedFrontmatter {
  hasFrontmatter: boolean
  entries: Array<{ key: string; value: string; rest: string[]; raw: string }>
  body: string
}

export function splitFrontmatter(raw: string): ParsedFrontmatter {
  const header = FRONTMATTER.exec(raw)?.[1]
  const body = header === undefined ? raw.replace(/^\uFEFF/, "") : stripFrontmatter(raw)
  const blocks: string[][] = []

  for (const line of header?.split(/\r?\n/) ?? []) {
    const last = blocks.at(-1)

    if (last && (/^\s/.test(line) || !line.trim())) last.push(line)
    else blocks.push([line])
  }

  const entries = blocks.map(([first = "", ...rest]) => {
    const match = KEY_LINE.exec(first)
    return {
      key: match?.[1] ?? "",
      value: match?.[2]?.trim() ?? "",
      rest,
      raw: [first, ...rest].join("\n").trimEnd(),
    }
  })

  return { hasFrontmatter: header !== undefined, entries, body }
}
