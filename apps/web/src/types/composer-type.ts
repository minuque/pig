import type { ComposerAttachmentBatch } from "@/types/attachment-type.js"

export interface MentionSession {
  id: string
  title: string
  project?: string | undefined
}

export type StopPhase = "idle" | "pending" | "timedOut" | "landed"

export interface QueueDraftPatch {
  id: string
  text: string
  attachments?: ComposerAttachmentBatch | undefined
}
