import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createAgentSession,
  DefaultResourceLoader,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type AgentSession,
} from "@earendil-works/pi-coding-agent"
import { canonicalizePath } from "../system/directory.js"
import { SessionNotFoundError } from "./runtime-types.js"
import { serializeEntries } from "./service-support.js"

export type ExportFormat = "html" | "jsonl"

export interface ExportedSession {
  content: string
  contentType: string
  filename: string
}

type Runtime = Awaited<ReturnType<typeof ModelRuntime.create>>

export async function exportSessionFile(
  path: string,
  sessionId: string,
  format: ExportFormat,
  options: { agentDir: string; runtime: () => Promise<Runtime> },
): Promise<ExportedSession> {
  const filename = `pig-session-${sessionId.replace(/[^\w.-]/g, "_")}.${format}`

  if (format === "jsonl") {
    const manager = SessionManager.open(path)
    const header = manager.getHeader()

    if (!header) throw new SessionNotFoundError(`Session ${sessionId} not found`)
    return {
      content: serializeEntries(header, manager.getBranch()),
      contentType: "application/x-ndjson; charset=utf-8",
      filename,
    }
  }

  const dir = await mkdtemp(join(tmpdir(), "pig-export-"))
  let session: AgentSession | undefined

  try {
    const copyPath = join(dir, "session.jsonl")

    await copyFile(path, copyPath)
    const manager = SessionManager.open(copyPath)
    const header = manager.getHeader()

    if (!header) throw new SessionNotFoundError(`Session ${sessionId} not found`)
    const cwd = canonicalizePath(manager.getCwd() || process.cwd())
    const settingsManager = SettingsManager.inMemory()
    const resourceLoader = new DefaultResourceLoader({
      cwd,
      agentDir: options.agentDir,
      settingsManager,
      noExtensions: true,
      noSkills: true,
      noPromptTemplates: true,
      noThemes: true,
      noContextFiles: true,
    })

    await resourceLoader.reload()
    const created = await createAgentSession({
      cwd,
      agentDir: options.agentDir,
      modelRuntime: await options.runtime(),
      settingsManager,
      resourceLoader,
      sessionManager: manager,
      noTools: "all",
    })

    session = created.session
    const outPath = await session.exportToHtml(join(dir, "session.html"))
    const content = await readFile(outPath, "utf8")

    return {
      content,
      contentType: "text/html; charset=utf-8",
      filename,
    }
  } finally {
    session?.dispose()
    await rm(dir, { recursive: true, force: true })
  }
}
