import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { collectEntries, nextVersion } from "./release-bump.mjs"

describe("nextVersion", () => {
  it("patch 只加最后一位", () => {
    assert.equal(nextVersion("0.1.4"), "0.1.5")
    assert.equal(nextVersion("0.1.4", "patch"), "0.1.5")
  })

  it("minor 加中间一位并清零", () => {
    assert.equal(nextVersion("0.1.4", "minor"), "0.2.0")
    assert.equal(nextVersion("1.9.9", "minor"), "1.10.0")
  })

  it("major 加第一位并清零", () => {
    assert.equal(nextVersion("0.1.4", "major"), "1.0.0")
    assert.equal(nextVersion("2.3.4", "major"), "3.0.0")
  })

  it("拒绝不认识的粒度和非 x.y.z 版本", () => {
    assert.throws(() => nextVersion("0.1.4", "premajor"), /只支持 patch \/ minor \/ major/)
    assert.throws(() => nextVersion("0.1", "patch"), /不是 x\.y\.z 形式/)
    assert.throws(() => nextVersion("v0.1.4", "patch"), /不是 x\.y\.z 形式/)
  })
})

describe("collectEntries", () => {
  it("feat 归新增，fix 与 perf、refactor、style 归改进", () => {
    const { features, improvements } = collectEntries(
      [
        "feat(preview): 图片改用独立看图器",
        "fix(ui): 悬停卡去掉白框",
        "perf(transcript): 拖动时不再整页重算",
        "refactor(layout): 侧栏滑动抽成 usePanelSlide",
        "style(ui): 弹窗内边距统一",
      ].join("\n"),
    )

    assert.deepEqual(
      features.map((entry) => entry.scope),
      ["preview"],
    )
    assert.deepEqual(
      improvements.map((entry) => entry.type),
      ["fix", "perf", "refactor", "style"],
    )
  })

  it("chore、docs、build、test 和 merge 提交跳过", () => {
    const { features, improvements, skipped } = collectEntries(
      [
        "chore(release): 发布 v0.1.4",
        "docs: 补发版说明",
        "build(deps): 升级 pi-coding-agent",
        "test(gateway): 补健康检查用例",
        "Merge remote-tracking branch 'origin/main'",
      ].join("\n"),
    )

    assert.equal(features.length, 0)
    assert.equal(improvements.length, 0)
    assert.equal(skipped.length, 5)
  })

  it("保留 scope、正文和 breaking 标记", () => {
    const { features } = collectEntries("feat(api)!: 移除旧协议")

    assert.deepEqual(features[0], {
      subject: "feat(api)!: 移除旧协议",
      type: "feat",
      scope: "api",
      text: "移除旧协议",
      breaking: true,
    })
  })

  it("空日志什么都不产出", () => {
    assert.deepEqual(collectEntries("\n  \n"), { features: [], improvements: [], skipped: [] })
  })
})
