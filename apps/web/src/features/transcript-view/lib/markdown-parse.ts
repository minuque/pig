import {
  createSerializedMarkdownParser,
  defineComarkPlugin,
  type ComarkParseFn,
  type MarkdownExitPlugin,
  type Node,
} from "comark"
import taskList from "comark/plugins/task-list"
import linkify from "comark/plugins/linkify"
import { enhanceMarkdownTypography } from "@features/transcript-view/lib/markdown-typography.js"
import type { TimelineTurn } from "@features/transcript-view/type.js"

const SCRIPT_PUNCTUATION = /(?=[\u3000-\u303f\uff00-\uffef\u060c\u061b\u061f\u06d4])[\p{P}\p{S}]/u
const endAtScriptPunctuation: MarkdownExitPlugin = (md) => {
  md.core.ruler.after("linkify", "end-autolink-at-script-punctuation", (state) => {
    for (const block of state.tokens) {
      const children = block.type === "inline" ? block.children : null

      if (!children) continue

      for (let index = 0; index + 2 < children.length; index++) {
        const [open, label, close] = children.slice(index, index + 3)

        if (
          open?.type !== "link_open" ||
          open.markup !== "linkify" ||
          label?.type !== "text" ||
          close?.type !== "link_close"
        )
          continue
        const at = label.content.search(/[^!-~]/u)

        if (at <= 0 || !SCRIPT_PUNCTUATION.test(label.content.charAt(at))) continue
        const url = label.content.slice(0, at).replace(/[!"'*,.:;?_~]+$/, "")
        const tail = new state.Token("text", "", 0)
        tail.content = label.content.slice(url.length)
        open.attrSet("href", md.normalizeLink(url))
        label.content = url
        children.splice(index + 3, 0, tail)
      }
    }
  })
}
const svgDataImages: MarkdownExitPlugin = (md) => {
  const validate = md.validateLink.bind(md)
  md.validateLink = (url) => /^data:image\/svg\+xml[;,]/i.test(url.trim()) || validate(url)
}
const strictLinkify = defineComarkPlugin(() => ({
  name: "strict-linkify",
  markdownItPlugins: [endAtScriptPunctuation, svgDataImages],
}))
const plugins = [taskList(), linkify({ fuzzyLink: false }), strictLinkify()]
const FINAL_CACHE_MAX = 256
const FINAL_CACHE_MAX_BYTES = 6 * 1024 * 1024
const FINAL_ENTRY_MAX_BYTES = 2 * 1024 * 1024
const finalCache = new Map<string, { text: string; nodes: Node[]; bytes: number }>()
let finalCacheBytes = 0

const TABLE_LINE = /^ {0,3}\|/
const TABLE_DELIMITER = /^ {0,3}\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/

export function withoutPendingTableRows(text: string): string {
  const endOffset = text.endsWith("\n") ? text.length - 1 : text.length

  if (endOffset <= 0) return text
  const lineStart = text.lastIndexOf("\n", endOffset - 1) + 1

  if (!TABLE_LINE.test(text.slice(lineStart, endOffset))) return text
  const lines = text.split("\n")

  if (TABLE_LINE.test(lines.at(-1) ?? "")) lines.pop()
  const end = lines.at(-1) === "" ? lines.length - 1 : lines.length
  let start = end

  while (start > 0 && TABLE_LINE.test(lines[start - 1] ?? "")) start -= 1

  if (start < end && !TABLE_DELIMITER.test(lines[start + 1] ?? "")) lines.length = start
  return lines.join("\n")
}

export function createStreamParser(): ComarkParseFn {
  const parse = createSerializedMarkdownParser({
    registerDefaultPlugins: false,
    plugins,
    headingIds: false,
  })
  return async (source, options) => {
    const text = options?.streaming ? withoutPendingTableRows(source) : source
    const result = await parse(text, options)
    return { ...result, nodes: enhanceMarkdownTypography(result.nodes) }
  }
}

export function cachedFinalNodes(key: string, text: string): Node[] | null {
  const hit = finalCache.get(key)

  if (!hit || hit.text !== text) return null
  finalCache.delete(key)
  finalCache.set(key, hit)
  return hit.nodes
}

export function storeFinalNodes(key: string, text: string, nodes: Node[]): void {
  const prev = finalCache.get(key)

  if (prev) {
    finalCacheBytes -= prev.bytes
    finalCache.delete(key)
  }

  const bytes = Math.max(256, text.length * 6)

  if (bytes > FINAL_ENTRY_MAX_BYTES) return
  finalCache.set(key, { text, nodes, bytes })
  finalCacheBytes += bytes

  while (finalCache.size > FINAL_CACHE_MAX || finalCacheBytes > FINAL_CACHE_MAX_BYTES) {
    const oldestKey = finalCache.keys().next().value

    if (oldestKey === undefined) break
    const oldest = finalCache.get(oldestKey)

    if (oldest) finalCacheBytes -= oldest.bytes
    finalCache.delete(oldestKey)
  }
}

const sharedFinalParser = createStreamParser()

export function parseFinalMarkdown(text: string) {
  return sharedFinalParser(text, { streaming: false })
}

export function isTurnMarkdownCached(turn: TimelineTurn, sessionId: string): boolean {
  for (const row of turn.rows) {
    if (row.role !== "assistant" || row.streaming || !row.text) continue
    const key = sessionId ? `${sessionId}/${row.id}` : row.id

    if (!cachedFinalNodes(key, row.text)) return false
  }

  return true
}

export async function prewarmMarkdown(key: string, text: string): Promise<void> {
  if (!text || cachedFinalNodes(key, text)) return
  const parsed = await sharedFinalParser(text, { streaming: false })
  storeFinalNodes(key, text, parsed.nodes)
}

export async function prewarmTurnMarkdown(turn: TimelineTurn, sessionId: string): Promise<void> {
  const tasks: Promise<void>[] = []

  for (const row of turn.rows) {
    if (row.role !== "assistant" || row.streaming || !row.text) continue
    const key = sessionId ? `${sessionId}/${row.id}` : row.id

    if (!cachedFinalNodes(key, row.text)) tasks.push(prewarmMarkdown(key, row.text))
  }

  if (tasks.length) await Promise.all(tasks)
}
