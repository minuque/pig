import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { parseChangelog } from "@features/settings/lib/changelog.js"

const read = (name: string) =>
  parseChangelog(readFileSync(new URL(`../../../../../../${name}`, import.meta.url), "utf8"))

describe("bundled changelog", () => {
  it("lists the same releases in both languages, each with notes", () => {
    const zh = read("CHANGELOG.md")
    const en = read("CHANGELOG.en.md")

    expect(zh.length).toBeGreaterThan(0)
    expect(en.map((entry) => entry.version)).toEqual(zh.map((entry) => entry.version))

    for (const entry of [...zh, ...en])
      expect(entry.sections.flatMap((section) => section.items).length).toBeGreaterThan(0)
  })

  it("reads the release date after the version", () => {
    expect(parseChangelog("## 0.1.1 - 2026-12-12\n### 修复\n- 白屏")).toEqual([
      { version: "0.1.1", date: "2026-12-12", sections: [{ title: "修复", items: ["白屏"] }] },
    ])
  })
})
