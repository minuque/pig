import { describe, expect, it } from "vitest"

import {
  checkSkillSource,
  deleteTarget,
  parseSkillDocument,
  serializeSkillDocument,
  skillBody,
} from "@features/settings/lib/skill-source.js"

describe("SKILL.md 检查", () => {
  it("缺 frontmatter 或 description 时 Pi 不加载，挡住保存", () => {
    expect(checkSkillSource("# 只有正文").error).toBe("frontmatter")
    expect(checkSkillSource("---\nname: a\n---\n\nbody").error).toBe("description")
  })

  it("name 缺省或不规范只是警告，可以保存", () => {
    expect(checkSkillSource("---\ndescription: x\n---\n")).toEqual({ warning: true })
    expect(checkSkillSource("---\nname: Bad_Name\ndescription: x\n---\n")).toEqual({
      warning: true,
    })
    expect(checkSkillSource("---\nname: good-one\ndescription: >\n  多行\n---\n")).toEqual({})
  })

  it("预览只渲染 frontmatter 之后的正文", () => {
    expect(skillBody("---\nname: a\ndescription: b\n---\n\n# 标题\n")).toBe("# 标题\n")
  })
})

describe("删除目标", () => {
  it("目录式 Skill 删整个目录，单文件 Skill 只删文件；都按所在根目录判断是否标准位置", () => {
    const roots = [String.raw`C:\agent\skills`]

    expect(deleteTarget(String.raw`C:\agent\skills\alpha\SKILL.md`, roots)).toEqual({
      path: String.raw`C:\agent\skills\alpha`,
      standard: true,
    })
    expect(deleteTarget(String.raw`C:\agent\skills\review.md`, roots)).toEqual({
      path: String.raw`C:\agent\skills\review.md`,
      standard: true,
    })
    expect(deleteTarget("D:/shared/alpha/SKILL.md", roots).standard).toBe(false)
  })
})

describe("SKILL.md 结构化编辑", () => {
  it("读出名称、多行 description、仅手动开关，未知字段原样保留", () => {
    const doc = parseSkillDocument(
      [
        "---",
        "name: review",
        "description: >",
        "  审查代码",
        "  并给出建议",
        "disable-model-invocation: true",
        "license: MIT",
        "metadata:",
        "  owner: team",
        "---",
        "",
        "# 正文",
        "",
      ].join("\n"),
    )

    expect(doc).toEqual({
      hasFrontmatter: true,
      name: "review",
      description: "审查代码 并给出建议",
      disableModelInvocation: true,
      extraFields: ["license: MIT", "metadata:\n  owner: team"],
      body: "# 正文\n",
    })
  })

  it("写回后 Pi 能加载，且再读一遍得到同样的内容", () => {
    const doc = {
      hasFrontmatter: true,
      name: "review",
      description: "第一行\n第二行: 含冒号",
      disableModelInvocation: true,
      extraFields: ["license: MIT"],
      body: "# 正文\n",
    }
    const raw = serializeSkillDocument(doc)

    expect(checkSkillSource(raw)).toEqual({})
    expect(parseSkillDocument(raw)).toEqual(doc)
    expect(serializeSkillDocument(parseSkillDocument(raw))).toBe(raw)
  })

  it("没有 frontmatter 的文件整段当正文，补上 description 后即可保存", () => {
    const doc = parseSkillDocument("# 只有正文\n")

    expect(doc.hasFrontmatter).toBe(false)
    expect(doc.body).toBe("# 只有正文\n")
    expect(checkSkillSource(serializeSkillDocument({ ...doc, description: "何时用" }))).toEqual({
      warning: true,
    })
  })
})
