import { existsSync } from "node:fs"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

import { run } from "./run.mjs"

const root = resolve(import.meta.dirname, "..")
const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8"))
const tag = `v${version}`
const outputDir = join(root, "release")
const outputs = [
  `Pig-${version}-x64-Setup.exe`,
  `Pig-${version}-x64-Setup.exe.blockmap`,
  "latest.yml",
]

function sameTagReleases() {
  const releases = JSON.parse(
    run("gh", ["api", "repos/minuque/pig/releases?per_page=100"], { cwd: root, capture: true }),
  )

  return releases.filter((release) => release.tag_name === tag)
}

function singleRelease() {
  const releases = sameTagReleases()

  if (releases.length > 1)
    throw new Error(
      `GitHub 上有 ${releases.length} 条 ${tag} 的 release，资产会被劈到不同 release 里，先在 GitHub 上删掉多余的：\n${releases
        .map(
          (release) =>
            `  ${release.id} draft=${release.draft} ${release.assets.map((asset) => asset.name).join("、") || "没有资产"}`,
        )
        .join("\n")}`,
    )

  const release = releases[0]

  if (release && !release.draft) throw new Error(`${tag} 已经发布过，不能覆盖已发布的资产`)
  return release
}

function uploadAssets(target, notesFile) {
  const files = outputs.map((name) => join(outputDir, name))

  for (const file of files) if (!existsSync(file)) throw new Error(`缺少 ${file}`)
  if (singleRelease()) {
    run("gh", ["release", "upload", tag, ...files, "--repo", "minuque/pig", "--clobber"], {
      cwd: root,
    })
  } else {
    run(
      "gh",
      [
        "release",
        "create",
        tag,
        ...files,
        "--repo",
        "minuque/pig",
        "--draft",
        "--target",
        target,
        "--title",
        tag,
        "--notes-file",
        notesFile,
      ],
      { cwd: root },
    )
  }

  const uploaded = new Set(singleRelease()?.assets.map((asset) => asset.name))
  const missing = outputs.filter((name) => !uploaded.has(name))

  if (missing.length) throw new Error(`${tag} 草稿缺少 ${missing.join("、")}`)
}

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

singleRelease()

run("pnpm", ["check"], { cwd: root })
run("pnpm", ["test:e2e"], { cwd: root })
run("node", [join(root, "scripts/release-win.mjs")], { cwd: root })

const dir = await mkdtemp(join(tmpdir(), "pig-release-"))
const notesFile = join(dir, "notes.md")

try {
  await writeFile(notesFile, notes)
  uploadAssets(target, notesFile)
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
