import { spawnSync } from "node:child_process"
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export const MARKER = "<!-- pr-evidence -->"

export function collectTests(report) {
  const tests = []
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? [])
        tests.push({ title: spec.title, file: spec.file, ...test })
    }

    for (const child of suite.suites ?? []) walk(child)
  }

  for (const suite of report.suites ?? []) walk(suite)
  return tests
}

export function coveredBy(test, changed) {
  const covers = (test.annotations ?? [])
    .filter((item) => item.type === "covers" && item.description)
    .map((item) => item.description)
  return changed.some((file) => covers.some((prefix) => file.startsWith(prefix)))
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function grepFor(tests, changed) {
  const titles = [
    ...new Set(tests.filter((test) => coveredBy(test, changed)).map((test) => test.title)),
  ]
  return titles.map(escapeRegExp).join("|")
}

function checkpointCaptions(test) {
  return new Map(
    (test.annotations ?? [])
      .filter((item) => item.type === "checkpoint" && item.description)
      .map((item) => item.description.split("\t")),
  )
}

function toGif(video, gif) {
  const result = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-i",
      video,
      "-vf",
      "fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4",
      gif,
    ],
    { stdio: "inherit" },
  )
  return result.status === 0
}

export function renderComment({ sha, entries }) {
  const lines = [
    MARKER,
    "## 自动验收证据",
    "",
    `由 \`pr-evidence\` workflow 在 \`${sha.slice(0, 7)}\` 上生成：跑与本次改动相关的 e2e 旅程，逐步截图并录屏。环境是隔离的临时目录和假模型供应商。评审意见另写。`,
    "",
  ]

  for (const entry of entries) {
    lines.push(`### ${entry.passed ? "✅" : "❌"} ${entry.title}`, "")

    if (entry.gif) lines.push(`![录屏](${entry.gif})`, "")

    if (entry.video) lines.push(`[原始录屏](${entry.video})`, "")

    for (const shot of entry.shots) {
      lines.push(
        `**${shot.name}**${shot.caption ? `：${shot.caption}` : ""}`,
        "",
        `![${shot.name}](${shot.url})`,
        "",
      )
    }
  }

  if (!entries.length) lines.push("本次改动没有涉及带 `@evidence` 标记的旅程。")
  return lines.join("\n")
}

function collect({ report, out, base, sha }) {
  const tests = collectTests(JSON.parse(readFileSync(report, "utf8")))
  const url = (path) => `${base}/${path}?raw=true`
  const entries = tests.map((test, index) => {
    const dir = `journey-${index + 1}`
    const result = test.results?.at(-1)
    const captions = checkpointCaptions(test)
    const entry = { title: test.title, passed: result?.status === "passed", shots: [] }

    mkdirSync(join(out, dir), { recursive: true })

    for (const attachment of result?.attachments ?? []) {
      if (attachment.contentType === "image/png" && attachment.body) {
        const file = `${dir}/${attachment.name}.png`
        writeFileSync(join(out, file), Buffer.from(attachment.body, "base64"))
        entry.shots.push({
          name: attachment.name,
          caption: captions.get(attachment.name),
          url: url(file),
        })
      } else if (attachment.contentType?.startsWith("video/") && attachment.path) {
        const video = `${dir}/walkthrough.webm`
        copyFileSync(attachment.path, join(out, video))
        entry.video = url(video)

        if (toGif(join(out, video), join(out, `${dir}/walkthrough.gif`)))
          entry.gif = url(`${dir}/walkthrough.gif`)
      }
    }

    return entry
  })

  writeFileSync(join(out, "comment.md"), renderComment({ sha, entries }))
}

function args(argv) {
  const options = {}

  for (let index = 0; index < argv.length; index += 2)
    options[argv[index].slice(2)] = argv[index + 1]
  return options
}

const [command, ...rest] = process.argv.slice(2)

if (command === "select") {
  const options = args(rest)
  const changed = readFileSync(options.changed, "utf8").split(/\r?\n/).filter(Boolean)
  process.stdout.write(
    grepFor(collectTests(JSON.parse(readFileSync(options.list, "utf8"))), changed),
  )
} else if (command === "collect") {
  collect(args(rest))
}
