import { readFileSync } from "node:fs"
import { join } from "node:path"

const configFile = join(import.meta.dirname, "../..", ".oxfmtrc.json")
/** @type {string[]} */
const ignorePatterns = JSON.parse(readFileSync(configFile, "utf8")).ignorePatterns
export const lintIgnores = ignorePatterns.flatMap(toLintGlob)

/** @param {string} line */
function toLintGlob(line) {
  if (line.includes("*")) return [line]

  if (line === "nul" || /\.[A-Za-z0-9]+$/.test(line.replace(/^\.+/, ""))) {
    return line.includes("/") ? [line] : [line, `**/${line}`]
  }

  const dir = line.replace(/\/$/, "")
  return [`${dir}/**`, `**/${dir}/**`]
}
