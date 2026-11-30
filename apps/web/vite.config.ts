import { readFileSync, realpathSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import vue from "@vitejs/plugin-vue"
import { defineConfig, type Plugin } from "vite"

import { webAliases } from "./vitest.shared.ts"

const gatewayTarget = process.env.GATEWAY_TARGET
const gatewayToken = process.env.GATEWAY_TOKEN
const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string }
const webRequire = createRequire(import.meta.url)
const comarkRequire = createRequire(webRequire.resolve("comark"))
const entitiesDecodePath = comarkRequire.resolve("entities/decode")
const streamDiffsDir = realpathSync(
  fileURLToPath(new URL("./node_modules/stream-diffs", import.meta.url)),
)
const pierreDiffsDir = realpathSync(join(dirname(streamDiffsDir), "@pierre/diffs"))
const toPosix = (filePath: string) => filePath.replaceAll("\\", "/")
const pierreHighlighterPath = toPosix(
  join(pierreDiffsDir, "dist/highlighter/shared_highlighter.js"),
)
const pierreRegisterThemePath = toPosix(
  join(pierreDiffsDir, "dist/highlighter/themes/registerCustomTheme.js"),
)

const MODULE_STUBS: Record<string, string> = {
  "\0pig-empty-shiki-langs": "export const bundledLanguages = {}",
  "\0pig-empty-shiki-core": [
    'export function createHighlighterCore() { throw new Error("shiki disabled") }',
    "export function normalizeTheme(theme) { return theme }",
    'export function createCssVariablesTheme() { throw new Error("shiki disabled") }',
  ].join("\n"),
  "\0pig-empty-pierre-themes": "export const themes = { getTheme() { return undefined } }",
  "\0pig-empty-shiki-backend":
    'export const ShikiHighlighter = { create() { throw new Error("shiki disabled") } }',
  "\0pig-empty-shiki-misc": [
    "export default undefined",
    "export const EncodedTokenMetadata = {}",
    "export const INITIAL = 0",
    'export function createOnigurumaEngine() { throw new Error("shiki disabled") }',
    'export function createJavaScriptRegexEngine() { throw new Error("shiki disabled") }',
  ].join("\n"),
  "\0pig-empty-comark-plugin": 'export default function () { return { name: "disabled" } }',
  "\0pig-empty-comark-frontmatter":
    "export function parseFrontmatter(input) { return { data: {}, content: input } }",
  "\0pig-empty-js-yaml": [
    "export function loadAll() { return [] }",
    'export function dump() { return "" }',
    "export const JSON_SCHEMA = {}",
    "export class YAMLException extends Error {}",
  ].join("\n"),
}

const COMARK_UNUSED_PLUGINS = new Set([
  "./plugins/components.js",
  "./plugins/attributes.js",
  "./plugins/alert.js",
  "./plugins/html.js",
  "./plugins/frontmatter.js",
])

function readBuiltinCodeThemes(): Set<string> {
  const source = readFileSync(
    new URL("./src/features/theme/code-themes.ts", import.meta.url),
    "utf8",
  )
  const themes = new Set<string>()

  for (const match of source.matchAll(/\b(?:light|dark):\s*"([^"]+)"/g)) {
    const name = match[1]

    if (name && name !== "tokyo-night-light") themes.add(name)
  }

  return themes
}

function pruneUnusedModules(): Plugin {
  const builtinThemes = readBuiltinCodeThemes()

  return {
    name: "pig-prune-unused-modules",
    enforce: "pre",
    apply: "build",
    resolveId(source, importer) {
      if (source === "shiki/langs") return "\0pig-empty-shiki-langs"

      if (source === "shiki/core") return "\0pig-empty-shiki-core"

      if (source === "@pierre/theming/themes") return "\0pig-empty-pierre-themes"

      if (source === "./backends/shiki.js" && importer && /@pierre[\\/]diffs[\\/]/.test(importer))
        return "\0pig-empty-shiki-backend"

      if (source.startsWith("shiki/")) return "\0pig-empty-shiki-misc"

      if (source === "entities" && importer && /(?:comark|markdown-exit)[\\/]/.test(importer))
        return entitiesDecodePath

      if (importer && /[\\/]comark[\\/]dist[\\/]/.test(importer)) {
        if (COMARK_UNUSED_PLUGINS.has(source)) return "\0pig-empty-comark-plugin"

        if (source === "./internal/frontmatter.js") return "\0pig-empty-comark-frontmatter"

        if (source === "js-yaml") return "\0pig-empty-js-yaml"
      }

      return null
    },
    load(id) {
      return MODULE_STUBS[id] ?? null
    },
    transform(code, id) {
      if (/stream-diffs[\\/]dist[\\/]pierre\.mjs$/.test(id)) {
        return {
          code: [
            `export { getSharedHighlighter } from ${JSON.stringify(pierreHighlighterPath)}`,
            `export { registerCustomTheme } from ${JSON.stringify(pierreRegisterThemePath)}`,
          ].join("\n"),
          map: null,
        }
      }

      if (/@pierre[\\/]diffs[\\/]dist[\\/]index\.js$/.test(id)) {
        return {
          code: [
            'export { FileDiff } from "./components/FileDiff.js"',
            'export { parseDiffFromFile } from "./utils/parseDiffFromFile.js"',
            'export { getSharedHighlighter } from "./highlighter/shared_highlighter.js"',
            'export { registerCustomTheme } from "./highlighter/themes/registerCustomTheme.js"',
            'export function File() { throw new Error("unused") }',
            'export function UnresolvedFile() { throw new Error("unused") }',
            'export function parsePatchFiles() { throw new Error("unused") }',
          ].join("\n"),
          map: null,
        }
      }

      if (!/@pierre[\\/]highlights[\\/]dist[\\/]themes[\\/]loader\.js$/.test(id)) return null
      const matched = new Set<string>()
      const lines = code.split(/\r?\n/).filter((line) => {
        const entry = line.match(/^\s*"([^"]+)":\s*\(\)\s*=>\s*import\(/)

        if (!entry) return true
        const name = entry[1]!

        if (!builtinThemes.has(name)) return false
        matched.add(name)
        return true
      })

      if (matched.size !== builtinThemes.size) {
        const missing = [...builtinThemes].filter((name) => !matched.has(name))
        throw new Error(`@pierre/highlights loader.js 缺少配置主题: ${missing.join(", ")}`)
      }

      return { code: lines.join("\n"), map: null }
    },
  }
}

export default defineConfig({
  plugins: [vue(), pruneUnusedModules()],
  define: {
    __PIG_VERSION__: JSON.stringify(version),
    __VUE_OPTIONS_API__: false,
    __VUE_PROD_DEVTOOLS__: false,
    __VUE_I18N_FULL_INSTALL__: false,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
  resolve: {
    alias: webAliases,
  },
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        strictExecutionOrder: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: "vendor-vue",
              test: /node_modules[\\/](?:vue|@vue|vue-router|vue-i18n|@intlify)[\\/]/,
            },
            {
              name: "vendor-ui",
              test(id) {
                if (!/node_modules[\\/]@ui-sdk[\\/]/.test(id)) return false
                return !/[\\/](?:tree|resizable|tabs|select|command|radio-group|slider|switch|table|field|toggle-group|listbox)(?:[-.\\/]|$)/.test(
                  id,
                )
              },
            },
            {
              name: "vendor-editor",
              test: /node_modules[\\/](?:@tiptap|prosemirror-[^\\/]+)[\\/]/,
            },
            {
              name: "vendor-markdown",
              test: /node_modules[\\/](?:comark|@comark|markdown-exit|entities)[\\/]/,
            },
            {
              name: "vendor-diffs",
              test: /node_modules[\\/]@pierre[\\/]diffs[\\/]dist[\\/](?:components|renderers|managers)[\\/]/,
            },
          ],
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5555,
    strictPort: true,
    open: false,
    watch: {
      ignored: ["**/dist/**", "**/test-results/**", "**/playwright-report/**", "**/.git/**"],
    },
    ...(gatewayTarget
      ? {
          proxy: {
            "/api": {
              target: gatewayTarget,
              changeOrigin: true,
              ws: true,
              configure: (proxy) => {
                const stamp = (proxyReq: { setHeader(name: string, value: string): void }) => {
                  if (gatewayToken) proxyReq.setHeader("authorization", `Bearer ${gatewayToken}`)
                }

                proxy.on("proxyReq", stamp)
                proxy.on("proxyReqWs", stamp)
              },
            },
          },
        }
      : {}),
  },
})
