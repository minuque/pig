const FRONTMATTER = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface SkillSourceCheck {
  error?: "frontmatter" | "description"
  warning?: true
}

function field(header: string, key: string): string {
  const match = new RegExp(`^${key}:[ \t]*(.*)$`, "m").exec(header)
  return match?.[1]?.trim().replace(/^["']|["']$/g, "") ?? ""
}

export function checkSkillSource(raw: string): SkillSourceCheck {
  const header = FRONTMATTER.exec(raw)?.[1]

  if (header === undefined) return { error: "frontmatter" }

  if (!field(header, "description")) return { error: "description" }
  const name = field(header, "name")
  return name && SKILL_NAME.test(name) ? {} : { warning: true }
}

export function skillBody(raw: string): string {
  return raw.replace(FRONTMATTER, "").replace(/^\s*\n/, "")
}

export function isValidSkillName(name: string): boolean {
  return SKILL_NAME.test(name)
}

export function samePath(a: string, b: string): boolean {
  const norm = (path: string) => path.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()
  return norm(a) === norm(b)
}

export function deleteTarget(
  filePath: string,
  roots: readonly string[],
): { path: string; standard: boolean } {
  const parent = (path: string) => path.replace(/[\\/][^\\/]+$/, "")
  const isDir = /[\\/]SKILL\.md$/.test(filePath)
  const path = isDir ? parent(filePath) : filePath
  return { path, standard: roots.some((root) => samePath(root, parent(path))) }
}

export interface SkillDocument {
  hasFrontmatter: boolean
  name: string
  description: string
  disableModelInvocation: boolean
  extraFields: string[]
  body: string
}

const KEY_LINE = /^([A-Za-z0-9_-]+):[ \t]*(.*)$/
const PLAIN_SAFE = /^[^\s>|'"&*!%@`{}[\]#?:,-][^\n]*$/
const RESERVED = /^(?:true|false|yes|no|on|off|null|~|[-+]?[\d.]+(?:e[-+]?\d+)?)$/i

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

function scalarValue(value: string, rest: string[]): string {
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

function yamlScalar(value: string): string {
  return PLAIN_SAFE.test(value) && !/: | #|\s$/.test(value) && !RESERVED.test(value)
    ? value
    : JSON.stringify(value)
}

export function parseSkillDocument(raw: string): SkillDocument {
  const header = FRONTMATTER.exec(raw)?.[1]
  const doc: SkillDocument = {
    hasFrontmatter: header !== undefined,
    name: "",
    description: "",
    disableModelInvocation: false,
    extraFields: [],
    body: header === undefined ? raw.replace(/^﻿/, "") : skillBody(raw),
  }
  const entries: string[][] = []

  for (const line of header?.split(/\r?\n/) ?? []) {
    const last = entries.at(-1)

    if (last && (/^\s/.test(line) || !line.trim())) last.push(line)
    else entries.push([line])
  }

  for (const [first = "", ...rest] of entries) {
    const match = KEY_LINE.exec(first)
    const value = match?.[2]?.trim() ?? ""

    if (match?.[1] === "name") doc.name = scalarValue(value, rest)
    else if (match?.[1] === "description") doc.description = scalarValue(value, rest)
    else if (match?.[1] === "disable-model-invocation")
      doc.disableModelInvocation = scalarValue(value, rest) === "true"
    else doc.extraFields.push([first, ...rest].join("\n").trimEnd())
  }

  return doc
}

export function serializeSkillDocument(doc: SkillDocument): string {
  const lines = [
    doc.name && `name: ${yamlScalar(doc.name)}`,
    doc.description && `description: ${yamlScalar(doc.description)}`,
    doc.disableModelInvocation && "disable-model-invocation: true",
    ...doc.extraFields,
  ].filter(Boolean)
  return ["---", ...lines, "---"].join("\n") + "\n\n" + doc.body
}
