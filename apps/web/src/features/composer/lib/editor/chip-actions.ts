import type { InjectionKey, Ref } from "vue"
import type { ReplyReference } from "@pig/protocol"
import type { ComposerAttachment } from "@/types/attachment-type.js"

export interface ComposerChipActions {
  editingCiteId: Readonly<Ref<string | null>>
  openFile(path: string): void
  jumpReply(target: { sessionId: string; entryId: string; text?: string | undefined }): void
  editReply(payload: { citeId: string; reference: ReplyReference; anchor: HTMLElement }): void
}

export const composerAttachmentKey: InjectionKey<(id: string) => ComposerAttachment | undefined> =
  Symbol("composer-attachment")

export const composerChipActionsKey: InjectionKey<ComposerChipActions> =
  Symbol("composer-chip-actions")
