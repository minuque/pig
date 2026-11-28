import type { SessionSnapshot, TranscriptItem, TranscriptProgress } from "@pig/protocol"

export interface TranscriptState {
  readonly snapshot: SessionSnapshot
  readonly progressItems: ReadonlyMap<string, TranscriptItem>
  readonly progressOrder: readonly string[]
  readonly toolCallBuffers: ReadonlyMap<string, string>
  readonly replacedIds: ReadonlyMap<string, string>
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }

function parsePartialInput(value: string): Json {
  try {
    return JSON.parse(value) as Json
  } catch {
    return value
  }
}

export function createTranscriptState(
  snapshot: SessionSnapshot,
  replacedIds: ReadonlyMap<string, string> = new Map(),
): TranscriptState {
  return {
    snapshot,
    progressItems: new Map(),
    progressOrder: [],
    toolCallBuffers: new Map(),
    replacedIds: new Map(replacedIds),
  }
}

export function applyTranscriptSnapshot(
  state: TranscriptState,
  snapshot: SessionSnapshot,
): TranscriptState {
  if (state.snapshot.id === snapshot.id && snapshot.revision < state.snapshot.revision) return state
  return createTranscriptState(
    snapshot,
    state.snapshot.id === snapshot.id ? state.replacedIds : new Map(),
  )
}

function setProgressItem(
  state: TranscriptState,
  item: TranscriptItem,
  replaces?: string,
): TranscriptState {
  const progressItems = new Map(state.progressItems)
  let progressOrder = state.progressOrder
  let replacedIds = state.replacedIds

  if (replaces && replaces !== item.id) {
    progressItems.delete(replaces)
    replacedIds = new Map(state.replacedIds).set(replaces, item.id)

    if (progressItems.has(item.id)) {
      progressOrder = progressOrder.filter((id) => id !== replaces)
    } else {
      const at = progressOrder.indexOf(replaces)
      progressOrder =
        at >= 0
          ? progressOrder.map((id, index) => (index === at ? item.id : id))
          : [...progressOrder, item.id]
    }
  } else if (!progressItems.has(item.id)) {
    progressOrder = [...progressOrder, item.id]
  }

  progressItems.set(item.id, item)
  return { ...state, progressItems, progressOrder, replacedIds }
}

export function applyTranscriptProgress(
  state: TranscriptState,
  progress: TranscriptProgress,
): TranscriptState {
  if (progress.type === "item_started" || progress.type === "item_updated")
    return setProgressItem(state, progress.item)

  if (progress.type === "item_finished") {
    const toolCallBuffers = new Map(state.toolCallBuffers)
    const prefixes = [progress.item.id, progress.replaces].filter(
      (id): id is string => typeof id === "string" && id.length > 0,
    )

    for (const key of toolCallBuffers.keys())
      if (prefixes.some((id) => key.startsWith(`${id}:`))) toolCallBuffers.delete(key)
    return setProgressItem({ ...state, toolCallBuffers }, progress.item, progress.replaces)
  }

  const item =
    state.progressItems.get(progress.messageId) ??
    state.snapshot.transcript.find(({ id }) => id === progress.messageId)

  if (!item || item.role !== "assistant") return state
  const prevPart = item.content[progress.contentIndex]

  if (!prevPart) return state
  let toolCallBuffers = state.toolCallBuffers
  let nextPart = prevPart

  if (progress.kind === "text" && prevPart.type === "text") {
    nextPart = { ...prevPart, text: prevPart.text + progress.delta }
  } else if (progress.kind === "thinking" && prevPart.type === "thinking") {
    nextPart = { ...prevPart, thinking: prevPart.thinking + progress.delta }
  } else if (progress.kind === "toolCall" && prevPart.type === "toolCall") {
    const key = `${progress.messageId}:${progress.contentIndex}`
    const existing =
      state.toolCallBuffers.get(key) ?? (typeof prevPart.input === "string" ? prevPart.input : "")
    const buffer = existing + progress.delta
    toolCallBuffers = new Map(state.toolCallBuffers).set(key, buffer)
    nextPart = { ...prevPart, input: parsePartialInput(buffer) }
  } else {
    return state
  }

  const content = item.content.slice()
  content[progress.contentIndex] = nextPart
  return setProgressItem({ ...state, toolCallBuffers }, { ...item, content })
}

export function selectTranscript(state: TranscriptState): readonly TranscriptItem[] {
  const transcript = state.snapshot.transcript.map((item) => {
    const targetId = state.replacedIds.get(item.id) ?? item.id
    return state.progressItems.get(targetId) ?? item
  })
  const ids = new Set(transcript.map((item) => item.id))

  for (const id of state.progressOrder) {
    const item = state.progressItems.get(id)

    if (!ids.has(id) && item) {
      transcript.push(item)
      ids.add(id)
    }
  }

  for (const item of state.snapshot.queuedSteer) {
    if (ids.has(item.id)) continue
    transcript.push(item)
    ids.add(item.id)
  }

  return transcript
}
