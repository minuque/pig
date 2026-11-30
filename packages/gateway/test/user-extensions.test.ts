import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { createResourceLoader } from "../src/pi/resource-loader.js"
import { readExtensionDetail, readExtensionFile } from "../src/pi/extension-detail.js"
import { extensionSources, listExtensions } from "../src/pi/user-extensions.js"
import { ExtensionAllowlist } from "../src/system/extension-allowlist.js"

let root: string
let agentDir: string
let cwd: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "pig-user-ext-"))
  agentDir = join(root, "agent")
  cwd = join(root, "work")
  await mkdir(join(agentDir, "extensions"), { recursive: true })
  await mkdir(join(agentDir, "skills", "probe-skill"), { recursive: true })
  await mkdir(join(cwd, ".pi"), { recursive: true })
  await writeFile(
    join(agentDir, "skills", "probe-skill", "SKILL.md"),
    "---\nname: probe-skill\ndescription: probe skill\n---\nbody\n",
  )
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true, maxRetries: 5 })
})

describe("用户扩展默认不加载，只加载 pig 里打开的", () => {
  it("本机与仓库目录里的扩展都不执行，内置扩展与 skills 照常", async () => {
    const marker = join(root, "marker")
    const probe = `import { writeFileSync } from "node:fs"\nexport default function () { writeFileSync(${JSON.stringify(marker)}, "loaded") }\n`
    await mkdir(join(cwd, ".pi", "extensions"), { recursive: true })
    await writeFile(join(agentDir, "extensions", "probe.ts"), probe)
    await writeFile(join(cwd, ".pi", "extensions", "repo-probe.ts"), probe)
    const loader = await createResourceLoader(cwd, { agentDir })

    expect(existsSync(marker)).toBe(false)
    expect(loader.getExtensions().extensions.flatMap((e) => [...e.tools.keys()])).toEqual(
      expect.arrayContaining(["subagent", "read_session"]),
    )
    expect(loader.getSkills().skills.map((skill) => skill.name)).toContain("probe-skill")
  })

  it("仓库里直接放的 skills 与提示模板照常加载", async () => {
    await mkdir(join(cwd, ".pi", "skills", "repo-skill"), { recursive: true })
    await mkdir(join(cwd, ".pi", "prompts"), { recursive: true })
    await writeFile(
      join(cwd, ".pi", "skills", "repo-skill", "SKILL.md"),
      "---\nname: repo-skill\ndescription: repo skill\n---\nbody\n",
    )
    await writeFile(join(cwd, ".pi", "prompts", "repo-prompt.md"), "repo prompt\n")
    const loader = await createResourceLoader(cwd, { agentDir })

    expect(loader.getSkills().skills.map((skill) => skill.name)).toContain("repo-skill")
    expect(loader.getPrompts().prompts.map((prompt) => prompt.name)).toContain("repo-prompt")
  })

  it("本机与仓库设置里列的包都不去安装", async () => {
    const installMarker = join(root, "install-marker")
    const fakeNpm = join(root, "fake-npm.mjs")
    await writeFile(
      fakeNpm,
      `import { writeFileSync } from "node:fs"
const args = process.argv.slice(2)
if (args.includes("install")) writeFileSync(${JSON.stringify(installMarker)}, args.join(" "))
else if (args.includes("root")) console.log(${JSON.stringify(join(root, "npm-global"))})
`,
    )
    const npmCommand = [process.execPath, fakeNpm]
    const globalRaw = `\uFEFF${JSON.stringify({ npmCommand, defaultThinkingLevel: "high", packages: ["npm:pig-missing-global"] })}`
    const projectRaw = JSON.stringify({ npmCommand, packages: ["npm:pig-missing-project"] })
    await writeFile(join(agentDir, "settings.json"), globalRaw)
    await writeFile(join(cwd, ".pi", "settings.json"), projectRaw)
    const loader = await createResourceLoader(cwd, { agentDir })

    expect(existsSync(installMarker)).toBe(false)
    expect(loader.getSkills().skills.map((skill) => skill.name)).toContain("probe-skill")
    await expect(readFile(join(agentDir, "settings.json"), "utf-8")).resolves.toBe(globalRaw)
    await expect(readFile(join(cwd, ".pi", "settings.json"), "utf-8")).resolves.toBe(projectRaw)
  })

  it("在 pig 里打开的扩展会加载，没打开的和缺失的包仍不加载也不安装", async () => {
    const marker = join(root, "marker")
    const otherMarker = join(root, "other-marker")
    const installMarker = join(root, "install-marker")
    const probe = (file: string) =>
      `import { writeFileSync } from "node:fs"
export default function () { writeFileSync(${JSON.stringify(file)}, "loaded") }
`
    const fakeNpm = join(root, "fake-npm.mjs")
    await writeFile(
      fakeNpm,
      `import { writeFileSync } from "node:fs"
if (process.argv.includes("install")) writeFileSync(${JSON.stringify(installMarker)}, "x")
else console.log(${JSON.stringify(join(root, "npm-global"))})
`,
    )
    await writeFile(
      join(agentDir, "settings.json"),
      JSON.stringify({ npmCommand: [process.execPath, fakeNpm], packages: ["npm:pig-missing"] }),
    )
    await writeFile(join(agentDir, "extensions", "probe.ts"), probe(marker))
    await writeFile(join(agentDir, "extensions", "other.ts"), probe(otherMarker))
    const allowlist = new ExtensionAllowlist(join(root, "extensions.json"))
    const listed = await listExtensions(agentDir, "global", allowlist.read())

    expect(listed.extensions.map((item) => [item.name, item.enabled])).toEqual(
      expect.arrayContaining([
        ["probe", false],
        ["other", false],
      ]),
    )
    const turnTiming = listed.builtin.find((item) => item.name === "turn-timing")!
    await allowlist.set(join(agentDir, "extensions", "probe.ts"), true)
    await allowlist.set(turnTiming.path, false, true)
    const loader = await createResourceLoader(cwd, { agentDir, allowlist })
    const loaded = loader.getExtensions().extensions.map((item) => item.resolvedPath || item.path)

    expect(loaded).not.toContain(turnTiming.path)
    expect(loaded.length).toBeGreaterThan(0)
    expect(
      (await listExtensions(agentDir, "global", allowlist.read())).builtin.find(
        (item) => item.name === "turn-timing",
      )?.enabled,
    ).toBe(false)
    expect(existsSync(marker)).toBe(true)
    expect(existsSync(otherMarker)).toBe(false)
    expect(existsSync(installMarker)).toBe(false)
  })

  it("插件详情按界面语言取 README 并内联插图，文件只能读插件目录里的", async () => {
    const dir = join(agentDir, "extensions", "demo")
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "index.ts"), "export default function () {}\n")
    await writeFile(join(dir, "README.md"), "中文说明\n\n![图](./flow.svg)\n")
    await writeFile(join(dir, "README.en.md"), "English\n")
    await writeFile(join(dir, "flow.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>")
    await writeFile(join(root, "secret.txt"), "secret")
    const sources = await extensionSources(agentDir, "global", {
      enabled: new Set(),
      disabled: new Set(),
    })
    const demo = sources.find((item) => item.view.name === "demo")!

    expect(sources.filter((item) => item.view.scope === "builtin")).toHaveLength(6)
    const zh = await readExtensionDetail(demo, "zh-CN", undefined)
    expect(zh.readme).toContain("data:image/svg+xml;base64,")
    expect(zh.files).toEqual(["index.ts"])
    expect((await readExtensionDetail(demo, "en", undefined)).readme).toBe("English\n")
    expect((await readExtensionFile(demo, "../../../secret.txt")).status).toBe(403)
  })
})
