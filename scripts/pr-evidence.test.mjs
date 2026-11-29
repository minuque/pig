import assert from "node:assert/strict"
import { test } from "node:test"

import { grepFor, renderComment, MARKER } from "./pr-evidence.mjs"

const report = {
  suites: [
    {
      specs: [
        {
          title: "首启引导：选目录(后)进入工作台",
          tests: [
            { annotations: [{ type: "covers", description: "apps/web/src/features/onboarding/" }] },
          ],
        },
        {
          title: "一轮工作",
          tests: [
            { annotations: [{ type: "covers", description: "apps/web/src/features/composer/" }] },
          ],
        },
      ],
    },
  ],
}

test("只挑改动文件落在 covers 前缀下的旅程，标题按正则转义", () => {
  const tests = report.suites[0].specs.map((spec) => ({ title: spec.title, ...spec.tests[0] }))

  assert.equal(
    grepFor(tests, ["apps/web/src/features/onboarding/index.vue", "README.md"]),
    String.raw`首启引导：选目录\(后\)进入工作台`,
  )
  assert.equal(grepFor(tests, ["docs/PRODUCT.md"]), "")
})

test("评论带固定标记，便于原地更新", () => {
  assert.ok(renderComment({ sha: "abcdef123", entries: [] }).startsWith(MARKER))
})
