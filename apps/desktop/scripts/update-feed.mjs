import { createHash, randomBytes } from "node:crypto"
import { createServer } from "node:http"

const version = process.argv[2] ?? "0.1.1"
const port = Number(process.argv[3] ?? 8790)
const CHUNK = 160 * 1024
const INTERVAL_MS = 100
const fileName = `Pig-${version}-x64-Setup.exe`
const payload = randomBytes(8 * 1024 * 1024)
const sha512 = createHash("sha512").update(payload).digest("base64")
const manifest = [
  `version: ${version}`,
  "files:",
  `  - url: ${fileName}`,
  `    sha512: ${sha512}`,
  `    size: ${payload.length}`,
  `path: ${fileName}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  "",
].join("\n")

function streamSlowly(response) {
  let offset = 0
  const timer = setInterval(() => {
    response.write(payload.subarray(offset, offset + CHUNK))
    offset += CHUNK

    if (offset < payload.length) return
    clearInterval(timer)
    response.end()
  }, INTERVAL_MS)

  response.on("close", () => clearInterval(timer))
}

const server = createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname.slice(1)

  if (/^latest(-linux)?\.yml$/.test(path)) {
    response.writeHead(200, { "content-type": "text/yaml" })
    response.end(manifest)
    return
  }

  if (path === fileName) {
    response.writeHead(200, {
      "content-type": "application/octet-stream",
      "content-length": payload.length,
    })
    streamSlowly(response)
    return
  }

  response.writeHead(404)
  response.end()
})

server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${port}/`
  console.info(`[update-feed] v${version} → ${url}`)
  console.info(`[update-feed] 另开终端运行：PIG_UPDATE_FEED=${url} pnpm dev:desktop`)
})
