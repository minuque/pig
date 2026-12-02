import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { GitDiff, GitDiffFile } from "@pig/protocol"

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

async function resolveBase(
  cwd: string,
  git: GitRun,
): Promise<{ ref: string | null; commit: string } | null> {
  const remoteHead = (
    await git(["rev-parse", "--abbrev-ref", "origin/HEAD"], cwd).catch(() => "")
  ).trim()

  for (const ref of new Set([remoteHead, "origin/main", "origin/master"])) {
    if (!ref || ref === "origin/HEAD") continue
    const commit = await git(["merge-base", ref, "HEAD"], cwd).catch(() => "")

    if (commit.trim()) return { ref, commit: commit.trim() }
  }

  const head = await git(["rev-parse", "--verify", "HEAD"], cwd).catch(() => "")
  return head.trim() ? { ref: null, commit: head.trim() } : null
}

export async function readGitDiff(cwd: string, git: GitRun = runGit): Promise<GitDiff | null> {
  const base = await resolveBase(cwd, git)

  if (!base) return null
  const [branch, counts, numstat, untracked] = await Promise.all([
    git(["rev-parse", "--abbrev-ref", "HEAD"], cwd),
    base.ref ? git(["rev-list", "--left-right", "--count", `${base.ref}...HEAD`], cwd) : "0 0",
    git(["diff", "--numstat", "--no-renames", "-z", base.commit], cwd),
    git(["ls-files", "--others", "--exclude-standard", "-z"], cwd),
  ])
  const [behind = 0, ahead = 0] = counts.trim().split(/\s+/).map(Number)
  return {
    branch: branch.trim(),
    base: base.ref,
    ahead,
    behind,
    files: [...trackedFiles(numstat), ...untrackedFiles(untracked)],
  }
}
