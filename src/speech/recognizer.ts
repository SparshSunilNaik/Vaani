/**
 * Speech recognition adapters.
 *
 * - WebSpeechRecognizer: the browser's SpeechRecognition (Chrome/Edge/Safari).
 *   In Chrome, audio is streamed to Google's speech service by default.
 * - SimulatedRecognizer: deterministic transcripts injected by automated
 *   tests via window.__vaaniSim.say(text). The UI labels this mode clearly.
 */

export type RecognizerErrorKind =
  | 'permission_denied'
  | 'no_microphone'
  | 'no_speech'
  | 'network'
  | 'language_unsupported'
  | 'unsupported'
  | 'failed'
  /** Server-side provider problems (never silently retried with another service). */
  | 'service_unavailable'
  | 'quota_exceeded'
  | 'access_denied'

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
  readonly kind: 'webspeech' | 'simulated' | 'pulse'
  readonly supported: boolean
  start(lang: string, handlers: RecognizerHandlers): void
  stop(): void
  abort(): void
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type SR = any

function getCtor(): (new () => SR) | null {
  if (typeof window === 'undefined') return null
  const w = window as any
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function mapError(code: string): RecognizerErrorKind | null {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission_denied'
    case 'audio-capture':
      return 'no_microphone'
    case 'no-speech':
      return 'no_speech'
    case 'network':
      return 'network'
    case 'language-not-supported':
      return 'language_unsupported'
    case 'aborted':
      return null
    default:
      return 'failed'
  }
}

/** End the turn after this much silence following speech. */
export const END_SILENCE_MS = 2500
/** Hard cap on a single listening turn. */
export const MAX_TURN_MS = 30000

export class WebSpeechRecognizer implements Recognizer {
  readonly kind = 'webspeech' as const
  private rec: SR | null = null

  get supported() {
    return getCtor() !== null
  }

  start(lang: string, h: RecognizerHandlers) {
    const Ctor = getCtor()
    if (!Ctor) {
      h.onError?.('unsupported')
      h.onEnd?.()
      return
    }
    this.abort()
    const rec: SR = new Ctor()
    this.rec = rec
    rec.lang = lang
    rec.interimResults = true
    // Continuous mode so a natural pause ("My name is … Ananya Rao") does not end the
    // turn; we end it ourselves after a stretch of silence following speech.
    rec.continuous = true
    rec.maxAlternatives = 1
    let finalText = ''
    let interimText = ''
    let finalConf: number | null = null
    let delivered = false
    let silenceTimer: ReturnType<typeof setTimeout> | undefined
    const maxTimer = setTimeout(() => rec.stop(), MAX_TURN_MS)
    rec.onstart = () => h.onStart?.()
    rec.onresult = (ev: any) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i]
        if (r.isFinal) {
          finalText += (finalText ? ' ' : '') + r[0].transcript.trim()
          finalConf = typeof r[0].confidence === 'number' && r[0].confidence > 0 ? r[0].confidence : null
        } else interim += r[0].transcript
      }
      interimText = interim.trim()
      h.onPartial?.((finalText + ' ' + interimText).trim())
      clearTimeout(silenceTimer)
      silenceTimer = setTimeout(() => rec.stop(), END_SILENCE_MS)
    }
    rec.onerror = (ev: any) => {
      const kind = mapError(ev.error)
      if (kind) h.onError?.(kind, ev.message)
    }
    rec.onend = () => {
      clearTimeout(silenceTimer)
      clearTimeout(maxTimer)
      if (this.rec === rec) this.rec = null
      // If stopped mid-phrase, Chrome may not finalise the last interim result; keep it.
      const text = (finalText + ' ' + interimText).trim()
      if (!delivered && text) {
        delivered = true
        h.onFinal?.(text, finalConf)
      }
      h.onEnd?.()
    }
    try {
      rec.start()
    } catch (e) {
      h.onError?.('failed', String(e))
      h.onEnd?.()
    }
  }

  stop() {
    this.rec?.stop()
  }

  abort() {
    if (this.rec) {
      const r = this.rec
      this.rec = null
      try {
        r.onend = null
        r.abort()
      } catch {
        /* ignore */
      }
    }
  }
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

export function createRecognizer(): Recognizer {
  return isSimulationRequested() ? new SimulatedRecognizer() : new WebSpeechRecognizer()
}
