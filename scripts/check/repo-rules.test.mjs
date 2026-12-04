import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { auditFeatures, auditRepo } from "./repo-rules.mjs"

function audit(contents, dirs = []) {
  return auditRepo({
    files: Object.keys(contents),
    read: (file) => contents[file],
    isDir: (dir) => dirs.includes(dir),
  })
}

describe("repo-rules", () => {
  it("拦截超长功能代码、本地补丁、非精确版本、错位单测与 types 命名", () => {
    const problems = audit(
      {
        "apps/web/src/big.vue": "x\n".repeat(1000),
        "apps/web/src/i18n/zh.ts": "x\n".repeat(1500),
        "package.json": JSON.stringify({
          devDependencies: { a: "^1.0.0", "patch-package": "8.0.0", b: "1.2.3" },
          peerDependencies: { c: "*" },
        }),
        "patches/a.patch": "",
        "apps/web/test/features/gone/a.test.ts": "",
        "apps/web/test/features/kept/a.test.ts": "",
        "apps/web/test/loose.test.ts": "",
        "apps/web/src/types/attachment.ts": "",
      },
      ["apps/web/src/features/kept"],
    )

    assert.deepEqual(
      problems.map((problem) => problem.split(":")[0]),
      [
        "apps/web/src/big.vue",
        "package.json",
        "package.json",
        "patches/a.patch",
        "apps/web/test/features/gone/a.test.ts",
        "apps/web/test/loose.test.ts",
        "apps/web/src/types/attachment.ts",
      ],
    )
  })
})

describe("feature 目录", () => {
  it("拦截根目录杂项、单点无测的 lib 与跨模块引用 type.ts", () => {
    const contents = {
      "apps/web/tsconfig.json": JSON.stringify({
        compilerOptions: { paths: { "@features/*": ["./src/features/*"] } },
      }),
      "apps/web/src/features/a/index.vue": 'import { x } from "@features/a/lib/once.js"',
      "apps/web/src/features/a/stray.ts": "",
      "apps/web/src/features/a/lib/once.ts": "",
      "apps/web/src/features/a/lib/tested.ts": "",
      "apps/web/src/features/a/lib/inner.ts": "",
      "apps/web/src/features/a/lib/shared.ts": 'import "./inner.js"',
      "apps/web/src/features/a/type.ts": "",
      "apps/web/src/features/b/index.vue":
        'import "@features/a/lib/shared.js"\nimport type { T } from "@features/a/type.js"',
      "apps/web/src/features/b/hooks/use-b.ts": 'import "@features/a/lib/shared.js"',
      "apps/web/src/features/design-lab/demos/X.vue":
        'import type { T } from "@features/a/type.js"',
      "apps/web/test/features/a/lib/tested.test.ts": 'import "@features/a/lib/tested.js"',
    }
    const problems = auditFeatures({
      files: Object.keys(contents),
      read: (file) => contents[file],
    })

    assert.deepEqual(
      problems.map((problem) => problem.split(":")[0]),
      [
        "apps/web/src/features/a/stray.ts",
        "apps/web/src/features/a/lib/once.ts",
        "apps/web/src/features/b/index.vue",
      ],
    )
  })
})
