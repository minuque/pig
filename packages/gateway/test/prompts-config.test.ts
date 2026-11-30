import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  createPrompt,
  deletePrompt,
  isKnownPromptPath,
  listPrompts,
  readPromptFile,
  setPromptEnabled,
  updatePromptSettings,
  writePromptFile,
} from "../src/pi/prompts-config.js"

let temp: string
let home: string
let agentDir: string
let workspace: string
const saved = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }

beforeEach(async () => {
  temp = await mkdtemp(join(tmpdir(), "pig-prompts-"))
  home = join(temp, "home")
  agentDir = join(home, ".pi", "agent")
  workspace = join(temp, "ws")
  await mkdir(join(workspace, ".git"), { recursive: true })
  process.env.HOME = home
  process.env.USERPROFILE = home
})

afterEach(async () => {
  process.env.HOME = saved.HOME
  process.env.USERPROFILE = saved.USERPROFILE
  await rm(temp, { recursive: true, force: true, maxRetries: 5 })
})

async function writePrompt(
  root: string,
  name: string,
  content = `---\ndescription: about ${name}\nargument-hint: "<file>"\n---\n\nbody of ${name}\n`,
) {
  const file = join(root, "prompts", `${name}.md`)

  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, content)
  return file
}

const names = (items: { name: string }[]) => items.map((item) => item.name).sort()

describe("listPrompts", () => {
  it("区分全局与项目模板，全局模板在工作区作用域算继承", async () => {
    await writePrompt(agentDir, "review")
    await writePrompt(join(workspace, ".pi"), "deploy")

    const globalView = await listPrompts(agentDir, "global")

    expect(names(globalView.prompts)).toEqual(["review"])
    expect(globalView.inherited).toEqual([])
    expect(globalView.roots).toEqual([join(agentDir, "prompts")])

    const projectView = await listPrompts(agentDir, workspace)

    expect(names(projectView.prompts)).toEqual(["deploy"])
    expect(names(projectView.inherited)).toEqual(["review"])
    expect(projectView.roots).toEqual([join(workspace, ".pi", "prompts")])
  })

  it("支持自定义目录，并将失效 YAML 与同名冲突记入 diagnostics", async () => {
    const customDir = join(temp, "shared-prompts")

    await mkdir(customDir, { recursive: true })
    await writePrompt(agentDir, "dup")
    await writeFile(join(customDir, "dup.md"), "---\ndescription: extra\n---\n\nhi\n")
    await writePrompt(agentDir, "broken", "---\ndescription: a: b\n---\n\nbody\n")
    await updatePromptSettings(agentDir, "global", { customDirs: [customDir] })

    const view = await listPrompts(agentDir, "global")

    expect(names(view.prompts)).toEqual(["dup"])
    expect(view.customDirs).toEqual([customDir])
    expect(view.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "broken", name: "broken" }),
        expect.objectContaining({ kind: "collision", name: "dup" }),
      ]),
    )
  })
})

describe("setPromptEnabled & updatePromptSettings", () => {
  it("停用后仍列出并保留其余 settings，重新启用后清理空的 prompts 数组", async () => {
    const file = await writePrompt(agentDir, "review", "First non-empty line\nSecond line\n")

    await mkdir(agentDir, { recursive: true })
    await writeFile(
      join(agentDir, "settings.json"),
      JSON.stringify({ steeringMode: "all" }, null, 2),
    )

    await setPromptEnabled(agentDir, "global", file, false)
    const disabledView = await listPrompts(agentDir, "global")

    expect(disabledView.prompts).toEqual([
      expect.objectContaining({
        name: "review",
        description: "First non-empty line",
        enabled: false,
      }),
    ])

    await setPromptEnabled(agentDir, "global", file, true)
    const rawSettings = JSON.parse(
      await readFile(join(agentDir, "settings.json"), "utf8"),
    ) as Record<string, unknown>

    expect(rawSettings).toEqual({ steeringMode: "all" })
  })

  it("自定义目录去重并保留停用覆盖项，拒绝 -/+ /! 条目", async () => {
    const extraDir = join(temp, "extra")
    const file = await writePrompt(agentDir, "review")

    await mkdir(extraDir, { recursive: true })
    await setPromptEnabled(agentDir, "global", file, false)
    await updatePromptSettings(agentDir, "global", { customDirs: [extraDir, extraDir] })

    const savedSettings = JSON.parse(await readFile(join(agentDir, "settings.json"), "utf8")) as {
      prompts?: string[]
    }

    expect(savedSettings.prompts).toEqual([extraDir, `-${file}`])

    await expect(
      updatePromptSettings(agentDir, "global", { customDirs: ["-bad"] }),
    ).rejects.toThrow("invalid prompt directory")
  })
})

describe("create / write / delete prompt", () => {
  it("创建、读写校验并仅删除单个 .md 文件，不删除 prompts 目录", async () => {
    const keep = await writePrompt(agentDir, "keep")
    const created = await createPrompt(agentDir, "global", "fix-bug", "修复 Bug", "<issue>")

    expect(await isKnownPromptPath(agentDir, "global", created)).toBe(true)
    expect((await readPromptFile(created)).raw).toContain('argument-hint: "<issue>"')

    await expect(writePromptFile(created, "---\ndescription: a: b\n---\n")).rejects.toThrow()

    await writePromptFile(created, "---\ndescription: 更新\n---\n\n请排查 $ARGUMENTS\n")
    expect((await readPromptFile(created)).raw).toContain("请排查 $ARGUMENTS")

    await deletePrompt(created)
    expect(existsSync(created)).toBe(false)
    expect(existsSync(keep)).toBe(true)
    expect(existsSync(dirname(created))).toBe(true)
  })
})
