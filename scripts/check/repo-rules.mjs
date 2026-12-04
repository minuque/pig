import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { pathToFileURL } from "node:url"

const MAX_LINES = 1000
const LINE_LIMIT_EXEMPT = /^apps\/web\/src\/i18n\//
const MIRRORED_TEST_ROOTS = ["apps/web", "packages/ui"]
const TEST_ROOT_FILES = new Set(["setup.ts"])
const PINNED_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"]
const EXACT_VERSION = /^(?:\d+\.\d+\.\d+(?:-[\w.]+)?|workspace:.+|catalog:.*)$/

/**
 * @param {{ files: string[], read: (file: string) => string, isDir: (dir: string) => boolean }} repo
 * @returns {string[]}
 */
export function auditRepo({ files, read, isDir }) {
  const problems = []

  for (const file of files) {
    if (!/\.(?:ts|vue)$/.test(file) || LINE_LIMIT_EXEMPT.test(file)) continue

    const lines = read(file).split("\n").length

    if (lines > MAX_LINES)
      problems.push(`${file}: ${lines} 行，功能代码不超过 ${MAX_LINES} 行，先拆分`)
  }

  for (const file of files) {
    if (file.startsWith("patches/")) problems.push(`${file}: 依赖缺陷不打本地补丁`)

    if (file === "pnpm-workspace.yaml" && /^\s*patchedDependencies\s*:/m.test(read(file)))
      problems.push(`${file}: 依赖缺陷不打本地补丁（patchedDependencies）`)

    if (!file.endsWith("package.json")) continue

    const pkg = JSON.parse(read(file))

    if (pkg.pnpm?.patchedDependencies)
      problems.push(`${file}: 依赖缺陷不打本地补丁（patchedDependencies）`)

    for (const field of PINNED_FIELDS) {
      for (const [name, version] of Object.entries(pkg[field] ?? {})) {
        if (name === "patch-package")
          problems.push(`${file}: 依赖缺陷不打本地补丁（patch-package）`)
        else if (!EXACT_VERSION.test(version))
          problems.push(`${file}: ${field}.${name} 是 ${version}，直接依赖锁精确版本`)
      }
    }
  }

  for (const root of MIRRORED_TEST_ROOTS) {
    const prefix = `${root}/test/`

    for (const file of files) {
      if (!file.startsWith(prefix)) continue

      const rel = file.slice(prefix.length)
      const dir = dirname(rel)

      if (dir === ".") {
        if (!TEST_ROOT_FILES.has(rel))
          problems.push(`${file}: 测试根目录只放 setup.ts，用例按 src 分层放`)
      } else if (!isDir(`${root}/src/${dir}`)) {
        problems.push(`${file}: ${root}/src/${dir} 不存在，单测目录镜像 src 分层`)
      }
    }
  }

  for (const file of files) {
    if (/^apps\/web\/src\/types\/[^/]+\.ts$/.test(file) && !file.endsWith("-type.ts"))
      problems.push(`${file}: types/ 下的文件按业务命名为 xxx-type.ts`)
  }

  return problems
}

function main() {
  const root = resolve(import.meta.dirname, "../..")
  const listed = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
  })

  if (listed.status !== 0) {
    console.error(listed.stderr)
    process.exit(1)
  }

  const files = listed.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((file) => existsSync(resolve(root, file)))
  const problems = auditRepo({
    files,
    read: (file) => readFileSync(resolve(root, file), "utf8"),
    isDir: (dir) => existsSync(resolve(root, dir)) && statSync(resolve(root, dir)).isDirectory(),
  })

  for (const problem of problems) console.error(problem)

  if (problems.length > 0) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main()
