/**
 * Smallest.ai Pulse recognition via Vaani's /api/speech/stt endpoint.
 *
 * Pipeline: microphone → local end-pointing (pauses allowed, ends after
 * silence or when the user taps stop) → 16 kHz WAV → POST to Vaani's server
 * → Pulse → transcript. Audio exists only in memory for one request.
 * On failure it reports an error; it NEVER falls back to another external
 * recogniser by itself — the user chooses.
 */
import type { Recognizer, RecognizerErrorKind, RecognizerHandlers } from './recognizer'
import { UtteranceCapture } from './audio'
import { SpeechServerError, transcribe } from './serverApi'
import type { Lang } from '../domain/types'

export function mapServerError(code: string): RecognizerErrorKind {
  switch (code) {
    case 'quota_exceeded':
    case 'rate_limited':
      return 'quota_exceeded'
    case 'access_denied':
      return 'access_denied'
    case 'audio_too_short':
      return 'no_speech'
    case 'network':
      return 'network'
    case 'upstream_timeout':
      return 'timeout'
    default:
      return 'service_unavailable'
  }
}

const TAG_TO_LANG: Record<string, Lang> = { 'en-IN': 'en', 'hi-IN': 'hi', 'kn-IN': 'kn' }

export class PulseRecognizer implements Recognizer {
  readonly kind = 'pulse' as const
  private capture: UtteranceCapture | null = null
  private ctrl: AbortController | null = null
  /** Last round-trip latency (ms) of the server transcription, for the UI/metrics. */
  lastLatencyMs: number | null = null

  constructor(private send: typeof transcribe = transcribe) {}

  get supported() {
    return UtteranceCapture.supported()
  }

  start(tag: string, h: RecognizerHandlers) {
    this.abort()
    const lang = TAG_TO_LANG[tag] ?? 'en'
    const capture = new UtteranceCapture()
    this.capture = capture
    h.onStart?.()
    capture.start({
      onEnd: (wav) => {
        if (this.capture !== capture) return
        this.capture = null
        if (!wav) {
          h.onError?.('no_speech')
          h.onEnd?.()
          return
        }
        void this.upload(wav, lang, h)
      },
      onError: (kind, detail) => {
        if (this.capture !== capture) return
        this.capture = null
        h.onError?.(kind, detail)
        h.onEnd?.()
      },
    })
  }

  /** Exposed for tests: send one recorded utterance and report the outcome. */
  async upload(wav: Uint8Array, lang: Lang, h: RecognizerHandlers) {
    const ctrl = new AbortController()
    this.ctrl = ctrl
    h.onProcessing?.()
    try {
      const r = await this.send(wav, lang, ctrl.signal)
      if (ctrl.signal.aborted) return
      this.lastLatencyMs = r.latencyMs
      if (r.text) h.onFinal?.(r.text, null)
      else h.onError?.('no_speech')
    } catch (e) {
      if (ctrl.signal.aborted) return
      h.onError?.(e instanceof SpeechServerError ? mapServerError(e.code) : 'failed')
    } finally {
      if (this.ctrl === ctrl) this.ctrl = null
      if (!ctrl.signal.aborted) h.onEnd?.()
    }
  }

  /** User tapped stop: transcribe what was said so far. */
  stop() {
    this.capture?.stop()
  }

  /** Cancel: discard audio and any in-flight request. */
  abort() {
    this.capture?.abort()
    this.capture = null
    this.ctrl?.abort()
    this.ctrl = null
  }
}
