/**
 * Speech recognition interface.
 *
 * Production provider: Smallest.ai Pulse (see pulseRecognizer.ts) through
 * Vaani's own server. The SimulatedRecognizer exists only for automated
 * tests (?simulate=1) and the UI labels it clearly whenever it is active.
 */

export type RecognizerErrorKind =
  | 'permission_denied'
  | 'no_microphone'
  | 'no_speech'
  | 'network'
  | 'unsupported'
  | 'failed'
  | 'service_unavailable'
  | 'quota_exceeded'
  | 'access_denied'
  | 'timeout'

export interface RecognizerHandlers {
  onStart?: () => void
  onPartial?: (text: string) => void
  /** Audio captured; waiting for a server-side transcript. */
  onProcessing?: () => void
  onFinal?: (text: string, confidence: number | null) => void
  onError?: (kind: RecognizerErrorKind, detail?: string) => void
  onEnd?: () => void
}

export interface Recognizer {
  readonly kind: 'pulse' | 'simulated'
  readonly supported: boolean
  start(lang: string, handlers: RecognizerHandlers): void
  stop(): void
  abort(): void
}

declare global {
  interface Window {
    __vaaniSim?: { say: (text: string) => void; fail: (kind: RecognizerErrorKind) => void; listening: () => boolean }
  }
}

/** Test-only recognizer. Never used unless the page is opened with ?simulate=1. */
export class SimulatedRecognizer implements Recognizer {
  readonly kind = 'simulated' as const
  readonly supported = true
  private handlers: RecognizerHandlers | null = null

  constructor() {
    if (typeof window !== 'undefined') {
      window.__vaaniSim = {
        say: (text: string) => {
          const h = this.handlers
          if (!h) throw new Error('Simulated recognizer is not listening')
          this.handlers = null
          h.onPartial?.(text)
          h.onFinal?.(text, 1)
          h.onEnd?.()
        },
        fail: (kind) => {
          const h = this.handlers
          this.handlers = null
          h?.onError?.(kind)
          h?.onEnd?.()
        },
        listening: () => this.handlers !== null,
      }
    }
  }

  start(_lang: string, h: RecognizerHandlers) {
    this.handlers = h
    h.onStart?.()
  }
  stop() {
    const h = this.handlers
    this.handlers = null
    h?.onEnd?.()
  }
  abort() {
    this.handlers = null
  }
}

export function isSimulationRequested(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('simulate') === '1'
}
