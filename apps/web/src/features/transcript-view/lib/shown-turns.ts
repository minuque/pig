export const EAGER_TURNS = 3
const MAX_SESSIONS = 10
const bySession = new Map<string, Map<string, number>>()

export function turnHeightsOf(sessionId: string): Map<string, number> {
  const known = bySession.get(sessionId)
  bySession.delete(sessionId)
  const heights = known ?? new Map<string, number>()
  bySession.set(sessionId, heights)

  for (const key of bySession.keys()) {
    if (bySession.size <= MAX_SESSIONS) break
    bySession.delete(key)
  }

  return heights
}
