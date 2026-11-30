import { execFile } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { readGitDiff } from "../src/system/git-diff.js"

const execFileAsync = promisify(execFile)
let dir: string

async function git(...args: string[]): Promise<void> {
  await execFileAsync("git", args, { cwd: dir })
}

async function commit(file: string, content: string, message: string): Promise<void> {
  await writeFile(path.join(dir, file), content)
  await git("add", file)
  await git("commit", "-q", "-m", message)
}

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "pig-git-diff-"))
  await git("init", "-q", "-b", "main")
  await git("config", "user.email", "test@example.com")
  await git("config", "user.name", "test")
  await git("config", "core.autocrlf", "false")
  await commit("a.txt", "one\ntwo\n", "init")
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe("readGitDiff", () => {
  it("没有 origin/main 时不给差异", async () => {
    expect(await readGitDiff(dir)).toBeNull()
  })

  it("合计分叉后的提交、未提交改动与未跟踪文件，并给出领先落后数", async () => {
    await git("update-ref", "refs/remotes/origin/main", "HEAD")
    await git("checkout", "-q", "-b", "feat")
    await commit("b.txt", "new\n", "feat")
    await git("checkout", "-q", "main")
    await commit("c.txt", "main only\n", "main moves")
    await git("update-ref", "refs/remotes/origin/main", "HEAD")
    await git("checkout", "-q", "feat")
    await writeFile(path.join(dir, "a.txt"), "one\n")
    await writeFile(path.join(dir, "draft.md"), "draft\n")

    expect(await readGitDiff(dir)).toEqual({
      branch: "feat",
      base: "origin/main",
      ahead: 1,
      behind: 1,
      files: [
        { path: "a.txt", added: 0, deleted: 1, untracked: false },
        { path: "b.txt", added: 1, deleted: 0, untracked: false },
        { path: "draft.md", added: null, deleted: null, untracked: true },
      ],
    })
  })
})
