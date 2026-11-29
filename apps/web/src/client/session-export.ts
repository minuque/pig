import { PlatformRequestError } from "@client/http.js"
import { routeUrl } from "@client/platform.js"

export async function downloadSessionExport(
  sessionId: string,
  format: "html" | "jsonl",
): Promise<void> {
  const requestId = crypto.randomUUID()
  const response = await fetch(
    routeUrl("GET /api/v1/platform/sessions/:sessionId/export", {
      params: { sessionId },
      query: { format },
    }),
    { headers: { "x-request-id": requestId } },
  )

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { code?: string }
    throw new PlatformRequestError(body.code ?? `HTTP_${response.status}`, requestId)
  }

  const filename =
    /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ??
    `pig-session-${sessionId}.${format}`
  const url = URL.createObjectURL(await response.blob())
  const anchor = document.createElement("a")

  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
