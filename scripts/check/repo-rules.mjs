import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, statSync } from "node:fs"
import { dirname, posix, resolve } from "node:path"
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

  problems.push(...auditFeatures({ files, read }))
  return problems
}

const WEB = "apps/web"
const FEATURES = `${WEB}/src/features/`
const FEATURE_ROOT_ENTRIES = new Set([
  "index.vue",
  "index.ts",
  "type.ts",
  "components",
  "hooks",
  "lib",
])
const FEATURE_ROOT_EXTRA = { "design-lab": new Set(["demos"]) }
const TYPE_SHARING_FEATURES = new Set(["design-lab"])
const IMPORT_SPEC = /(?:\bfrom\s*|\bimport\s*\(?\s*)"([^"]+)"/g
const REEXPORT_SPEC = /\bexport\s+(?:type\s+)?(?:\*|\{[^}]*\})\s*from\s*"([^"]+)"/g

function webAliases(read) {
  const paths = JSON.parse(read(`${WEB}/tsconfig.json`)).compilerOptions?.paths ?? {}

  return Object.entries(paths)
    .filter(([key]) => key.endsWith("/*"))
    .map(([key, [target]]) => [key.slice(0, -1), posix.join(WEB, target.slice(0, -1))])
}

function resolveSpec(spec, from, aliases) {
  const bare = spec.split("?")[0]
  let target

  if (bare.startsWith(".")) target = posix.join(posix.dirname(from), bare)
  else {
    const alias = aliases.find(([prefix]) => bare.startsWith(prefix))

    if (!alias) return undefined
    target = alias[1] + bare.slice(alias[0].length)
  }

  return target.replace(/\.js$/, ".ts")
}

function featureOf(file) {
  return file.startsWith(FEATURES) ? file.slice(FEATURES.length).split("/")[0] : undefined
}

/**
 * @param {{ files: string[], read: (file: string) => string }} repo
 * @returns {string[]}
 */
export function auditFeatures({ files, read }) {
  const problems = []
  const sources = files.filter(
    (file) => /^apps\/web\/(src|test)\//.test(file) && /\.(?:ts|vue)$/.test(file),
  )
  const aliases = files.includes(`${WEB}/tsconfig.json`) ? webAliases(read) : []
  const importers = new Map()

  for (const file of sources) {
    const code = read(file)
    const reexported = new Set(
      [...code.matchAll(REEXPORT_SPEC)].map((m) => resolveSpec(m[1], file, aliases)),
    )

    for (const match of code.matchAll(IMPORT_SPEC)) {
      const target = resolveSpec(match[1], file, aliases)

      if (!target) continue
      const list = importers.get(target) ?? []
      list.push({ file, reexport: reexported.has(target) })
      importers.set(target, list)
    }
  }

  for (const file of files) {
    const feature = featureOf(file)

    if (!feature) continue
    const entry = file.slice(FEATURES.length + feature.length + 1).split("/")[0]

    if (!FEATURE_ROOT_ENTRIES.has(entry) && !FEATURE_ROOT_EXTRA[feature]?.has(entry))
      problems.push(
        `${file}: feature 根目录只放 index.vue、index.ts、type.ts 与 components/、hooks/、lib/`,
      )

    const users = importers.get(file) ?? []

    if (entry === "lib" && file.endsWith(".ts")) {
      const libPrefix = `${FEATURES}${feature}/lib/`
      const prod = new Set(users.filter((u) => u.file.startsWith(`${WEB}/src/`)).map((u) => u.file))
      const kept =
        prod.size >= 2 ||
        users.some(
          (u) => u.reexport || u.file.startsWith(`${WEB}/test/`) || u.file.startsWith(libPrefix),
        )

      if (!kept)
        problems.push(
          `${file}: lib/ 只放多处消费、有单测或被同模块 lib 引用的逻辑；单点消费放回调用处`,
        )
    }

    if (file === `${FEATURES}${feature}/type.ts`) {
      for (const user of users) {
        const from = featureOf(user.file)

        if (user.file.startsWith(`${WEB}/test/`) || from === feature) continue

        if (from && TYPE_SHARING_FEATURES.has(from)) continue
        problems.push(`${user.file}: 引用了 ${file}；跨模块共用的类型放 types/xxx-type.ts`)
      }
    }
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
