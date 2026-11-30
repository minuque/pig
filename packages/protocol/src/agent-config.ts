export type McpExposure = "codemode" | "deferred" | "direct" | "hidden"

export type AgentConfigScope = "global" | (string & {})

export interface McpServerView {
  name: string
  transport: "stdio" | "http"
  enabled: boolean
  exposure: McpExposure
  override: boolean
  config: Record<string, unknown>
}

export interface McpInvalidEntry {
  name: string
  message: string
}

export interface McpScopeView {
  file: string
  servers: McpServerView[]
  inherited: McpServerView[]
  invalid: McpInvalidEntry[]
}

export interface SkillView {
  name: string
  description: string
  filePath: string
  enabled: boolean
  disableModelInvocation: boolean
}

export interface SkillDiagnosticView {
  kind: "broken" | "collision"
  path: string
  message: string
  name?: string
}

export interface SkillScopeView {
  roots: string[]
  skills: SkillView[]
  inherited: SkillView[]
  diagnostics: SkillDiagnosticView[]
  enableSkillCommands: boolean
  customDirs: string[]
}

export interface SkillFileView {
  raw: string
  files: string[]
}

export interface McpToolAnnotations {
  title?: string
  readOnlyHint?: boolean
  destructiveHint?: boolean
  idempotentHint?: boolean
  openWorldHint?: boolean
}

export interface McpToolView {
  name: string
  title?: string
  description?: string
  inputSchema?: Record<string, unknown>
  outputSchema?: Record<string, unknown>
  annotations?: McpToolAnnotations
}

export interface McpProbe {
  status: "connected" | "needs-auth" | "failed" | "disabled"
  tools: McpToolView[]
  error?: string
}

export interface McpProbeReport {
  probes: Record<string, McpProbe>
  note?: string
}

export interface ExtensionView {
  path: string
  name: string
  source: string
  scope: "builtin" | "user" | "project"
  piEnabled: boolean
  enabled: boolean
}

export interface ExtensionScopeView {
  builtin: ExtensionView[]
  extensions: ExtensionView[]
  inherited: ExtensionView[]
}

export interface ExtensionCapability {
  name: string
  description: string
}

export interface ExtensionDetailView {
  readme: string
  files: string[]
  entry: string
  loaded: boolean
  tools: ExtensionCapability[]
  commands: ExtensionCapability[]
}

export interface PromptTemplateView {
  name: string
  description: string
  argumentHint?: string
  filePath: string
  enabled: boolean
}

export interface PromptDiagnosticView {
  kind: "broken" | "collision"
  path: string
  name: string
  message: string
}

export interface PromptScopeView {
  roots: string[]
  prompts: PromptTemplateView[]
  inherited: PromptTemplateView[]
  diagnostics: PromptDiagnosticView[]
  customDirs: string[]
}

export interface PromptFileView {
  raw: string
}
