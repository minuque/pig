import { existsSync } from "node:fs"
import { mkdir, readFile, rm } from "node:fs/promises"
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import {
  DefaultPackageManager,
  DefaultResourceLoader,
  parseFrontmatter,
  type PromptTemplate,
  type ResolvedResource,
} from "@earendil-works/pi-coding-agent"
import type {
  AgentConfigScope,
  PromptDiagnosticView,
  PromptFileView,
  PromptScopeView,
  PromptTemplateView,
} from "@pig/protocol"

import { writeTextAtomic } from "../system/pig-file.js"
import { PiSettingsError } from "./pi-settings.js"
import { settingsWithoutPackages } from "./resource-loader.js"

const PROMPT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function key(path: string): string {
  const full = resolve(path)
  return process.platform === "win32" ? full.toLowerCase() : full
}

function settingsFile(agentDir: string, scope: AgentConfigScope): string {
  return scope === "global" ? join(agentDir, "settings.json") : join(scope, ".pi", "settings.json")
}

function settingsBase(agentDir: string, scope: AgentConfigScope): string {
  return scope === "global" ? agentDir : join(scope, ".pi")
}

function isOverrideEntry(entry: string): boolean {
  return entry.startsWith("-") || entry.startsWith("+") || entry.startsWith("!")
}

function promptEntries(parsed: Record<string, unknown>): string[] {
  return Array.isArray(parsed.prompts)
    ? parsed.prompts.filter((item): item is string => typeof item === "string")
    : []
}

function promptRoots(agentDir: string, scope: AgentConfigScope): string[] {
  return scope === "global" ? [join(agentDir, "prompts")] : [join(scope, ".pi", "prompts")]
}

function bodySummary(body: string): string {
  const firstLine = body.split(/\r?\n/).find((line) => line.trim())

  if (!firstLine) return ""
  return firstLine.length > 60 ? `${firstLine.slice(0, 60)}...` : firstLine
}

async function viewOf(
  resource: ResolvedResource,
  loaded: PromptTemplate | undefined,
): Promise<PromptTemplateView> {
  if (loaded) {
    return {
      name: loaded.name,
      description: loaded.description,
      ...(loaded.argumentHint ? { argumentHint: loaded.argumentHint } : {}),
      filePath: resource.path,
      enabled: resource.enabled,
    }
  }

  let frontmatter: Record<string, unknown> = {}
  let body = ""

  try {
    const parsed = parseFrontmatter<Record<string, unknown>>(await readFile(resource.path, "utf8"))
    frontmatter = parsed.frontmatter
    body = parsed.body
  } catch {}

  const description =
    typeof frontmatter.description === "string" ? frontmatter.description : bodySummary(body)
  const argumentHint =
    typeof frontmatter["argument-hint"] === "string" ? frontmatter["argument-hint"] : undefined

  return {
    name: resource.path.split(/[\\/]/).pop()?.replace(/\.md$/, "") ?? "",
    description,
    ...(argumentHint ? { argumentHint } : {}),
    filePath: resource.path,
    enabled: resource.enabled,
  }
}

async function scan(agentDir: string, scope: AgentConfigScope) {
  const cwd = scope === "global" ? agentDir : scope
  const settingsManager = settingsWithoutPackages(cwd, agentDir)
  const resolved = (await new DefaultPackageManager({ cwd, agentDir, settingsManager }).resolve())
    .prompts
  const loader = new DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noThemes: true,
  })

  await loader.reload()
  const result = loader.getPrompts()
  return {
    resolved,
    prompts: result.prompts,
    diagnostics: result.diagnostics,
  }
}

async function readSettings(agentDir: string, scope: AgentConfigScope) {
  const file = settingsFile(agentDir, scope)

  if (!existsSync(file)) {
    return { file, parsed: {} as Record<string, unknown>, indent: "  " }
  }

  const text = await readFile(file, "utf8")
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const indent = (clean && /^([ \t]+)\S/m.exec(clean)?.[1]) || "  "
  let parsed: unknown

  try {
    parsed = clean ? JSON.parse(clean) : {}
  } catch {
    throw new PiSettingsError(409, "INVALID_SETTINGS_JSON")
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new PiSettingsError(409, "INVALID_SETTINGS_JSON")
  }

  return { file, parsed: parsed as Record<string, unknown>, indent }
}

async function writeSettings(file: string, parsed: Record<string, unknown>, indent: string) {
  await mkdir(dirname(file), { recursive: true })
  await writeTextAtomic(file, `${JSON.stringify(parsed, null, indent)}\n`)
}

export async function listPrompts(
  agentDir: string,
  scope: AgentConfigScope,
): Promise<PromptScopeView> {
  const [{ resolved, prompts, diagnostics }, { parsed }] = await Promise.all([
    scan(agentDir, scope),
    readSettings(agentDir, scope),
  ])
  const loaded = new Map(prompts.map((prompt) => [key(prompt.filePath), prompt]))
  const own: PromptTemplateView[] = []
  const inherited: PromptTemplateView[] = []
  const issues: PromptDiagnosticView[] = []
  const ownPaths = new Set<string>()

  for (const resource of resolved) {
    const isOwn = scope === "global" || resource.metadata.scope === "project"

    if (scope === "global" && resource.metadata.scope !== "user") continue
    const prompt = loaded.get(key(resource.path))
    const view = await viewOf(resource, prompt)

    if (isOwn) ownPaths.add(key(resource.path))

    if (resource.enabled && !prompt) {
      if (!isOwn) continue

      const messages = diagnostics
        .filter((d) => d.type !== "collision" && d.path && key(d.path) === key(resource.path))
        .map((d) => d.message)

      issues.push({
        kind: "broken",
        path: resource.path,
        name: view.name,
        message: messages.join("; "),
      })
      continue
    }

    ;(isOwn ? own : inherited).push(view)
  }

  for (const d of diagnostics) {
    const loser = d.collision?.loserPath

    if (d.type === "collision" && loser && ownPaths.has(key(loser))) {
      issues.push({
        kind: "collision",
        path: loser,
        name: d.collision?.name ?? "",
        message: d.message,
      })
    }
  }

  return {
    roots: promptRoots(agentDir, scope),
    prompts: own,
    inherited,
    diagnostics: issues,
    customDirs: promptEntries(parsed).filter((item) => !isOverrideEntry(item)),
  }
}

export async function isKnownPromptPath(
  agentDir: string,
  scope: AgentConfigScope,
  path: string,
): Promise<boolean> {
  const view = await listPrompts(agentDir, scope)
  const known = [...view.prompts, ...view.inherited]
    .map((prompt) => prompt.filePath)
    .concat(view.diagnostics.map((d) => d.path))
  return known.some((item) => key(item) === key(path))
}

export async function updatePromptSettings(
  agentDir: string,
  scope: AgentConfigScope,
  patch: { customDirs?: string[] },
): Promise<void> {
  const { file, parsed, indent } = await readSettings(agentDir, scope)

  if (Array.isArray(patch.customDirs)) {
    const dirs = patch.customDirs.map((item) => item.trim())

    if (dirs.some((item) => !item || isOverrideEntry(item))) {
      throw new Error("invalid prompt directory")
    }

    const current = Array.isArray(parsed.prompts) ? (parsed.prompts as unknown[]) : []
    const overrides = current.filter((item) => typeof item !== "string" || isOverrideEntry(item))
    const next = [...new Set(dirs), ...overrides]

    if (next.length > 0) parsed.prompts = next
    else delete parsed.prompts
  }

  await writeSettings(file, parsed, indent)
}

function excludeEntry(agentDir: string, scope: AgentConfigScope, filePath: string): string {
  const root = promptRoots(agentDir, scope).find((dir) => key(filePath).startsWith(key(dir) + sep))

  if (scope === "global" || !root) return filePath
  const rel = relative(dirname(root), filePath)
  return !rel.startsWith("..") && !isAbsolute(rel) ? rel.split(sep).join("/") : filePath
}

export async function setPromptEnabled(
  agentDir: string,
  scope: AgentConfigScope,
  filePath: string,
  enabled: boolean,
): Promise<void> {
  const base = settingsBase(agentDir, scope)
  const { file, parsed, indent } = await readSettings(agentDir, scope)
  const current = Array.isArray(parsed.prompts) ? (parsed.prompts as unknown[]) : []
  const entry = excludeEntry(agentDir, scope, filePath)
  const excludes = (item: unknown) =>
    typeof item === "string" &&
    (item === `-${entry}` ||
      (item.startsWith("-") && key(resolve(base, item.slice(1))) === key(filePath)))
  const next = current.filter((item) => !excludes(item))

  if (!enabled) next.push(`-${entry}`)

  if (next.length > 0) parsed.prompts = next
  else delete parsed.prompts

  await writeSettings(file, parsed, indent)
}

export async function readPromptFile(path: string): Promise<PromptFileView> {
  return { raw: await readFile(path, "utf8") }
}

export async function writePromptFile(path: string, raw: string): Promise<void> {
  parseFrontmatter(raw)
  await writeTextAtomic(path, raw)
}

export async function createPrompt(
  agentDir: string,
  scope: AgentConfigScope,
  name: string,
  description: string,
  argumentHint = "",
): Promise<string> {
  if (!PROMPT_NAME.test(name)) throw new Error(`invalid prompt name "${name}"`)

  const file =
    scope === "global"
      ? join(agentDir, "prompts", `${name}.md`)
      : join(scope, ".pi", "prompts", `${name}.md`)

  if (existsSync(file)) throw new Error(`prompt "${name}" already exists`)

  const metaLines: string[] = []

  if (description.trim()) metaLines.push(`description: ${JSON.stringify(description.trim())}`)

  if (argumentHint.trim()) metaLines.push(`argument-hint: ${JSON.stringify(argumentHint.trim())}`)

  const initial = metaLines.length > 0 ? `---\n${metaLines.join("\n")}\n---\n\n` : ""

  await mkdir(dirname(file), { recursive: true })
  await writeTextAtomic(file, initial)
  return file
}

export async function deletePrompt(path: string): Promise<void> {
  await rm(path, { force: true })
}
