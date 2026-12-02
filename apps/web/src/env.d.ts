/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GATEWAY_TARGET?: string
}

declare module "*.css"

declare module "*.svg?url" {
  const src: string
  export default src
}

interface ScrollIntoViewOptions {
  container?: "all" | "nearest"
}

declare const __PIG_VERSION__: string

type DesktopUpdatePhase =
  | "idle"
  | "checking"
  | "latest"
  | "available"
  | "downloading"
  | "ready"
  | "error"

interface DesktopUpdateState {
  supported: boolean
  auto: boolean
  phase: DesktopUpdatePhase
  failure?: "check" | "download"
  version: string
  latest?: string
  progress: number
  checkedAt?: number
  updatedFrom?: string
}

interface Window {
  pigDesktop?: {
    setThemeColor(color: string): void
    openPath?(path: string): Promise<boolean>
    update?: {
      getState(): Promise<DesktopUpdateState | undefined>
      check(): Promise<void>
      download(): Promise<void>
      install(): Promise<void>
      setAuto(value: boolean): Promise<void>
      onChange(listener: (state: DesktopUpdateState) => void): () => void
    }
    window: {
      minimize(): void
      toggleMaximize(): void
      close(): void
      forceClose(): void
      setCloseGuard(guarded: boolean): void
      onCloseRequested(listener: () => void): () => void
      isMaximized(): Promise<boolean>
      onMaximizedChange(listener: (maximized: boolean) => void): () => void
    }
  }
}
