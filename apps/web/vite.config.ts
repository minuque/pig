import { readFileSync } from "node:fs"
import vue from "@vitejs/plugin-vue"
import { defineConfig, type Plugin } from "vite"

import { webAliases } from "./vitest.shared.ts"

const gatewayTarget = process.env.GATEWAY_TARGET
const gatewayToken = process.env.GATEWAY_TOKEN
const { version } = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
) as { version: string }

const SHIKI_STUBS: Record<string, string> = {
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
}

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

function pruneUnusedHighlighter(): Plugin {
  const builtinThemes = readBuiltinCodeThemes()

  return {
    name: "pig-prune-unused-highlighter",
    enforce: "pre",
    apply: "build",
    resolveId(source, importer) {
      if (source === "shiki/langs") return "\0pig-empty-shiki-langs"

      if (source === "shiki/core") return "\0pig-empty-shiki-core"

      if (source === "@pierre/theming/themes") return "\0pig-empty-pierre-themes"

      if (source === "./backends/shiki.js" && importer && /@pierre[\\/]diffs[\\/]/.test(importer))
        return "\0pig-empty-shiki-backend"

      if (source.startsWith("shiki/")) return "\0pig-empty-shiki-misc"
      return null
    },
    load(id) {
      return SHIKI_STUBS[id] ?? null
    },
    transform(code, id) {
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
  plugins: [vue(), pruneUnusedHighlighter()],
  define: {
    __PIG_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: webAliases,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: "vendor-vue",
              test: /node_modules[\\/](?:vue|@vue|vue-router|vue-i18n|@intlify)[\\/]/,
            },
            {
              name: "vendor-ui",
              test: /node_modules[\\/]@ui-sdk[\\/]/,
            },
            {
              name: "vendor-editor",
              test: /node_modules[\\/](?:@tiptap|prosemirror-[^\\/]+)[\\/]/,
            },
            {
              name: "vendor-markdown",
              test: /node_modules[\\/](?:comark|@comark|markdown-exit|js-yaml|entities)[\\/]/,
            },
            {
              name: "vendor-diffs",
              test: /node_modules[\\/]@pierre[\\/]diffs[\\/]/,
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
