import {
  FRONTMATTER,
  samePath,
  scalarValue,
  splitFrontmatter,
  stripFrontmatter,
  yamlScalar,
} from "./frontmatter.js"

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export interface SkillSourceCheck {
  error?: "frontmatter" | "description"
  warning?: true
}

export { samePath }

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
  return stripFrontmatter(raw)
}

export function isValidSkillName(name: string): boolean {
  return SKILL_NAME.test(name)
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

export function parseSkillDocument(raw: string): SkillDocument {
  const parsed = splitFrontmatter(raw)
  const doc: SkillDocument = {
    hasFrontmatter: parsed.hasFrontmatter,
    name: "",
    description: "",
    disableModelInvocation: false,
    extraFields: [],
    body: parsed.body,
  }

  for (const entry of parsed.entries) {
    if (entry.key === "name") doc.name = scalarValue(entry.value, entry.rest)
    else if (entry.key === "description") doc.description = scalarValue(entry.value, entry.rest)
    else if (entry.key === "disable-model-invocation")
      doc.disableModelInvocation = scalarValue(entry.value, entry.rest) === "true"
    else doc.extraFields.push(entry.raw)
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
