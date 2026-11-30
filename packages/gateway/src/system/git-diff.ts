import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { GitDiff, GitDiffFile } from "@pig/protocol"

const BASE = "origin/main"
const GIT_TIMEOUT_MS = 15_000
const GIT_MAX_BUFFER = 32 * 1024 * 1024
const execFileAsync = promisify(execFile)

export type GitRun = (args: string[], cwd: string) => Promise<string>

const runGit: GitRun = async (args, cwd) =>
  (
    await execFileAsync("git", args, {
      cwd,
      encoding: "utf8",
      windowsHide: true,
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: GIT_MAX_BUFFER,
    })
  ).stdout

function lineCount(value: string | undefined): number | null {
  const count = Number(value)
  return value === "-" || !Number.isInteger(count) ? null : count
}

function trackedFiles(numstat: string): GitDiffFile[] {
  return numstat
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const [added, deleted, ...rest] = record.split("\t")
      return {
        path: rest.join("\t"),
        added: lineCount(added),
        deleted: lineCount(deleted),
        untracked: false,
      }
    })
}

function untrackedFiles(list: string): GitDiffFile[] {
  return list
    .split("\0")
    .filter(Boolean)
    .map((path) => ({ path, added: null, deleted: null, untracked: true }))
}

export async function readGitDiff(cwd: string, git: GitRun = runGit): Promise<GitDiff | null> {
  const base = await git(["merge-base", BASE, "HEAD"], cwd).catch(() => undefined)

  if (!base) return null
  const [branch, counts, numstat, untracked] = await Promise.all([
    git(["rev-parse", "--abbrev-ref", "HEAD"], cwd),
    git(["rev-list", "--left-right", "--count", `${BASE}...HEAD`], cwd),
    git(["diff", "--numstat", "--no-renames", "-z", base.trim()], cwd),
    git(["ls-files", "--others", "--exclude-standard", "-z"], cwd),
  ])
  const [behind = 0, ahead = 0] = counts.trim().split(/\s+/).map(Number)
  return {
    branch: branch.trim(),
    base: BASE,
    ahead,
    behind,
    files: [...trackedFiles(numstat), ...untrackedFiles(untracked)],
  }
}
