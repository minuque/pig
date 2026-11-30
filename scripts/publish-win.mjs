import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import { run } from "./run.mjs"

const root = resolve(import.meta.dirname, "..")
const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8"))
const tag = `v${version}`

async function changelogSection(file) {
  const text = (await readFile(join(root, file), "utf8")).replaceAll("\r\n", "\n")
  const start = text.indexOf(`\n## ${version}\n`)

  if (start < 0) throw new Error(`${file} 里没有 ${version} 这一节`)
  const body = text.slice(start + `\n## ${version}\n`.length)
  const end = body.indexOf("\n## ")
  const section = (end < 0 ? body : body.slice(0, end)).trim()

  if (!section.replace(/^###.*$/gm, "").trim())
    throw new Error(`${file} 里 ${version} 这一节还是空的，先写发布说明`)
  return section
}

const notes = [
  await changelogSection("CHANGELOG.md"),
  await changelogSection("CHANGELOG.en.md"),
].join("\n\n---\n\n")
const target = run("git", ["rev-parse", "HEAD"], { cwd: root, capture: true }).trim()

process.env.GH_TOKEN ||= run("gh", ["auth", "token"], { capture: true }).trim()

run("node", [join(root, "scripts/release-win.mjs")], { cwd: root })

const dir = await mkdtemp(join(tmpdir(), "pig-release-"))
const notesFile = join(dir, "notes.md")

try {
  await writeFile(notesFile, notes)
  run(
    "gh",
    [
      "release",
      "edit",
      tag,
      "--repo",
      "minuque/pig",
      "--draft=false",
      "--latest",
      "--target",
      target,
      "--title",
      tag,
      "--notes-file",
      notesFile,
    ],
    { cwd: root },
  )
} finally {
  await rm(dir, { recursive: true, force: true })
}

console.info(`${tag} 已发布：https://github.com/minuque/pig/releases/tag/${tag}`)
