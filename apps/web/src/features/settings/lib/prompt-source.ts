import {
  samePath,
  scalarValue,
  splitFrontmatter,
  stripFrontmatter,
  yamlScalar,
} from "./frontmatter.js"

const PROMPT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export { samePath }

export function isValidPromptName(name: string): boolean {
  return PROMPT_NAME.test(name)
}

export function promptBody(raw: string): string {
  return stripFrontmatter(raw)
}

export function deleteTarget(
  filePath: string,
  roots: readonly string[],
): { path: string; standard: boolean } {
  const parent = filePath.replace(/[\\/][^\\/]+$/, "")
  return { path: filePath, standard: roots.some((root) => samePath(root, parent)) }
}

export interface PromptDocument {
  hasFrontmatter: boolean
  description: string
  argumentHint: string
  extraFields: string[]
  body: string
}

export function parsePromptDocument(raw: string): PromptDocument {
  const parsed = splitFrontmatter(raw)
  const doc: PromptDocument = {
    hasFrontmatter: parsed.hasFrontmatter,
    description: "",
    argumentHint: "",
    extraFields: [],
    body: parsed.body,
  }

  for (const entry of parsed.entries) {
    if (entry.key === "description") doc.description = scalarValue(entry.value, entry.rest)
    else if (entry.key === "argument-hint") doc.argumentHint = scalarValue(entry.value, entry.rest)
    else doc.extraFields.push(entry.raw)
  }

  return doc
}

export function serializePromptDocument(doc: PromptDocument): string {
  const lines = [
    doc.description.trim() && `description: ${yamlScalar(doc.description.trim())}`,
    doc.argumentHint.trim() && `argument-hint: ${yamlScalar(doc.argumentHint.trim())}`,
    ...doc.extraFields,
  ].filter(Boolean)

  if (lines.length === 0) return doc.body
  return ["---", ...lines, "---"].join("\n") + (doc.body ? `\n\n${doc.body}` : "\n")
}
