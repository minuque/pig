import { readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

import { run } from "./run.mjs"

const KINDS = ["patch", "minor", "major"]
const FEATURE_TYPES = ["feat"]
const IMPROVEMENT_TYPES = ["fix", "perf", "refactor", "style"]
const CONVENTIONAL = /^([a-z]+)(?:\(([^)]+)\))?(!)?: (.+)$/
const VERSION_LINE = /("version":\s*")[^"]+(")/
const root = resolve(import.meta.dirname, "..")
const CHANGELOGS = ["CHANGELOG.md", "CHANGELOG.en.md"]
const VERSION_FILES = ["package.json", "apps/desktop/package.json"]

export function nextVersion(version, kind = "patch") {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version)

  if (!parts) throw new Error(`当前版本 ${version} 不是 x.y.z 形式，无法自增`)
  if (!KINDS.includes(kind)) throw new Error(`只支持 ${KINDS.join(" / ")}，收到 ${kind}`)
  const [major, minor, patch] = parts.slice(1).map(Number)

  if (kind === "major") return `${major + 1}.0.0`
  if (kind === "minor") return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

export function collectEntries(log) {
  const features = []
  const improvements = []
  const skipped = []

  for (const line of log.split("\n")) {
    const subject = line.trim()

    if (!subject) continue
    const parsed = CONVENTIONAL.exec(subject)

    if (!parsed) {
      skipped.push(subject)
      continue
    }

    const [, type, scope, breaking, text] = parsed
    const entry = { subject, type, scope, text, breaking: Boolean(breaking) }

    if (FEATURE_TYPES.includes(type)) features.push(entry)
    else if (IMPROVEMENT_TYPES.includes(type)) improvements.push(entry)
    else skipped.push(subject)
  }

  return { features, improvements, skipped }
}

async function bumpFile(file, version) {
  const path = join(root, file)
  const text = await readFile(path, "utf8")

  if (!VERSION_LINE.test(text)) throw new Error(`${file} 里没有 version 字段`)
  await writeFile(path, text.replace(VERSION_LINE, `$1${version}$2`))
}

async function insertSection(file, version) {
  const path = join(root, file)
  const text = await readFile(path, "utf8")

  if (text.includes(`\n## ${version}\n`)) throw new Error(`${file} 里已经有 ## ${version} 这一节`)
  const anchor = text.indexOf("\n## ")

  if (anchor < 0) throw new Error(`${file} 里找不到 ## 版本标题`)
  await writeFile(path, `${text.slice(0, anchor + 1)}## ${version}\n\n${text.slice(anchor + 1)}`)
}

function report(current, next, kind, collected) {
  const { features, improvements, skipped } = collected
  const lines = [
    `${current} → ${next}（${kind}）`,
    "",
    `新增 ${features.length} 条，改进 ${improvements.length} 条，跳过 ${skipped.length} 条。`,
  ]

  for (const [title, entries] of [
    ["新增", features],
    ["改进", improvements],
  ]) {
    if (!entries.length) continue
    lines.push("", `${title}：`)
    for (const entry of entries) lines.push(`  ${entry.subject}`)
  }

  if (skipped.length) {
    lines.push("", "跳过：")
    for (const subject of skipped) lines.push(`  ${subject}`)
  }

  lines.push(
    "",
    `已改：${VERSION_FILES.join("、")} 的版本号，${CHANGELOGS.join("、")} 顶部各插了 ## ${next} 空节。`,
    `下一步：按上面的清单把两份 CHANGELOG 的 ## ${next} 写成人话，再提交 chore(release): 发布 v${next}，最后 pnpm release:publish。见 /release-publish。`,
  )

  return lines.join("\n")
}

async function main() {
  const kind = process.argv[2] ?? "patch"
  const current = JSON.parse(await readFile(join(root, "package.json"), "utf8")).version
  const next = nextVersion(current, kind)
  const tag = `v${current}`

  if (!run("git", ["tag", "--list", tag], { cwd: root, capture: true }).trim())
    throw new Error(`本地没有 ${tag} 标签，无法确定这一版的改动范围`)

  const log = run("git", ["log", "--pretty=%s", `${tag}..HEAD`], { cwd: root, capture: true })
  const collected = collectEntries(log)

  for (const file of VERSION_FILES) await bumpFile(file, next)
  for (const file of CHANGELOGS) await insertSection(file, next)

  console.info(report(current, next, kind, collected))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await main()
