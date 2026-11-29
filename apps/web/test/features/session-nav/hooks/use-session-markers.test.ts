import { describe, expect, it } from "vitest"
import { effectScope, nextTick, shallowRef } from "vue"
import type { SessionMetadata } from "@/types/common-type.js"
import { useSessionMarkers } from "@features/session-nav/hooks/use-session-markers.js"

const meta = (id: string, updatedAt: number) =>
  ({ id, cwd: "/w", createdAt: 1, updatedAt }) as unknown as SessionMetadata

describe("会话结果标记", () => {
  it("只标 pig 看着跑完的后台会话；外部更新不标，打开后清掉", async () => {
    const later = Date.now() + 60_000
    const sessions = shallowRef([meta("a", later), meta("b", later), meta("c", later)])
    const active = shallowRef<string | undefined>("a")
    const scope = effectScope()
    const markers = scope.run(() => useSessionMarkers(sessions, active))!

    sessions.value = [meta("a", later + 1), meta("b", later + 1), meta("c", later + 1)]
    markers.markFinished("a", "complete")
    markers.markFinished("b", "error")

    expect(markers.finishedOf("a")).toBeUndefined()
    expect(markers.finishedOf("b")).toBe("error")
    expect(markers.finishedOf("c")).toBeUndefined()

    active.value = "b"
    await nextTick()

    expect(markers.finishedOf("b")).toBeUndefined()
    scope.stop()
  })
})
