import type { Directive } from "vue"
import { useColorScheme } from "@features/theme/index.js"
import { ensureCustomCodeThemes, type CodeBlockTheme } from "@features/theme/lib/code-themes.js"

const preferredHighlighter = "highlights" as const

export type CodeTokens = { content: string; color?: string }[][]

const TOKEN_CACHE_MAX = 128
const TOKEN_CACHE_MAX_BYTES = 8 * 1024 * 1024
const TOKEN_ENTRY_MAX_BYTES = 2 * 1024 * 1024
const tokenCache = new Map<string, { tokens: CodeTokens; bytes: number }>()
let tokenCacheBytes = 0
export const isHighlightable = (code: string | undefined, language: string | undefined) =>
  Boolean(code && language && language !== "text" && code.length <= 100_000)

function hashText(text: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x811c9dc5

  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    h1 ^= code
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= code ^ (i & 0xff)
    h2 = Math.imul(h2, 0x01000193)
  }

  return `${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`
}

function tokenCacheKey(code: string, lang: string, theme: CodeBlockTheme): string {
  return `${theme}\0${lang}\0${code.length}\0${hashText(code)}\0${code.slice(0, 16)}\0${code.slice(-16)}`
}

function tokensBytes(tokens: CodeTokens): number {
  let bytes = 64

  for (const line of tokens) {
    bytes += 32

    for (const token of line) bytes += token.content.length * 2 + 32
  }

  return bytes
}

function idle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestIdleCallback === "function")
      requestIdleCallback(() => resolve(), { timeout: 500 })
    else setTimeout(resolve, 0)
  })
}

export async function highlightCodeTokens(
  code: string,
  lang: string,
  theme: CodeBlockTheme,
): Promise<CodeTokens> {
  const key = tokenCacheKey(code, lang, theme)
  const hit = tokenCache.get(key)

  if (hit) {
    tokenCache.delete(key)
    tokenCache.set(key, hit)
    return hit.tokens
  }

  const [{ getSharedHighlighter }] = await Promise.all([
    import("stream-diffs/pierre"),
    ensureCustomCodeThemes(),
  ])
  const highlighter = await getSharedHighlighter({
    themes: [theme],
    langs: [lang],
    preferredHighlighter,
  })

  await idle()
  const tokens = highlighter.codeToTokens(code, { lang, theme }).tokens
  const bytes = tokensBytes(tokens)

  if (bytes <= TOKEN_ENTRY_MAX_BYTES) {
    const prev = tokenCache.get(key)

    if (prev) {
      tokenCacheBytes -= prev.bytes
      tokenCache.delete(key)
    }

    tokenCache.set(key, { tokens, bytes })
    tokenCacheBytes += bytes

    while (tokenCache.size > TOKEN_CACHE_MAX || tokenCacheBytes > TOKEN_CACHE_MAX_BYTES) {
      const oldestKey = tokenCache.keys().next().value

      if (oldestKey === undefined) break
      const oldest = tokenCache.get(oldestKey)

      if (oldest) tokenCacheBytes -= oldest.bytes
      tokenCache.delete(oldestKey)
    }
  }

  return tokens
}

function renderTokenLine(el: HTMLElement, line: CodeTokens[number]) {
  el.replaceChildren(
    ...line.map((token) => {
      if (!token.color) return token.content
      const span = document.createElement("span")
      span.style.color = token.color
      span.textContent = token.content
      return span
    }),
  )
}

export const vTokenLine: Directive<HTMLElement, CodeTokens[number]> = {
  mounted: (el, { value }) => renderTokenLine(el, value),
  updated: (el, { value, oldValue }) => {
    if (value !== oldValue) renderTokenLine(el, value)
  },
}
let highlighterWork: Promise<void> | undefined

export function prefetchHighlighter(): void {
  if (highlighterWork) return
  const theme = useColorScheme().codeBlockProps.value.theme
  highlighterWork = Promise.all([import("stream-diffs/pierre"), ensureCustomCodeThemes()])
    .then(([{ getSharedHighlighter }]) => {
      return getSharedHighlighter({
        themes: [theme],
        langs: ["typescript", "bash"],
        preferredHighlighter,
      })
    })
    .then(() => undefined)
    .catch(() => undefined)
}
