/**
 * Speech synthesis: Smallest.ai Lightning v3.1 Pro via Vaani's /api/speech/tts.
 *
 * Only one utterance plays at a time; cancel() stops playback immediately.
 * Audio is cached in memory ONLY for static, non-personal prompts (question
 * texts, fixed phrases). Read-backs containing the user's data are never
 * cached or persisted. On failure the caller shows the reply as text and
 * offers a retry; there is no fallback to another speech engine.
 */
import type { Lang } from '../domain/types'
import { synthesize } from './serverApi'
import { encodeWav } from './audio'

/** 50 ms of silence used to unlock audio playback inside a user gesture. */
const SILENT_WAV = encodeWav(new Float32Array(800))

export type SpeakResult = 'ended' | 'cancelled' | 'unavailable' | 'failed'

export interface SpeechSynthesisProvider {
  readonly kind: 'lightning'
  available(lang: Lang): boolean
  speak(text: string, lang: Lang, opts?: { cacheable?: boolean }): { done: Promise<SpeakResult> }
  cancel(): void
}

const CACHE_LIMIT = 40
/** Lightning's model card recommends ≤ 250-character chunks; the server caps at 400. */
export const CHUNK_CHARS = 240

/** Split at sentence boundaries (., ?, !, ।) into chunks of at most `max` characters. */
export function chunkText(text: string, max = CHUNK_CHARS): string[] {
  // Closing quotes stay with their sentence (…ಘೋಷಿಸುತ್ತೇನೆ." ನೀವು…).
  const sentences = text.match(/[^.?!।]+[.?!।]*["”’']*\s*/g) ?? [text]
  const out: string[] = []
  let cur = ''
  for (const raw of sentences) {
    const sentence = raw.trim()
    if (!sentence) continue
    if ((cur + ' ' + sentence).trim().length <= max) cur = (cur + ' ' + sentence).trim()
    else {
      if (cur) out.push(cur)
      // A single over-long sentence is hard-split on spaces.
      let rest = sentence
      while (rest.length > max) {
        const cut = rest.lastIndexOf(' ', max) > 0 ? rest.lastIndexOf(' ', max) : max
        out.push(rest.slice(0, cut).trim())
        rest = rest.slice(cut).trim()
      }
      cur = rest
    }
  }
  if (cur) out.push(cur)
  return out
}

export class LightningTTS implements SpeechSynthesisProvider {
  readonly kind = 'lightning' as const
  private ctrl: AbortController | null = null
  private finish: ((r: SpeakResult) => void) | null = null
  private cache = new Map<string, Blob>()
  lastLatencyMs: number | null = null

  constructor(
    private langs: Partial<Record<Lang, string>>,
    private send: typeof synthesize = synthesize,
  ) {}

  available(lang: Lang) {
    return Boolean(this.langs[lang])
  }

  speak(text: string, lang: Lang, opts: { cacheable?: boolean } = {}) {
    this.cancel()
    const done = new Promise<SpeakResult>((resolve) => {
      this.finish = resolve
    })
    void this.run(text, lang, opts.cacheable === true)
    return { done }
  }

  private settle(r: SpeakResult) {
    const f = this.finish
    this.finish = null
    f?.(r)
  }

  private async fetchChunk(text: string, lang: Lang, cacheable: boolean, signal: AbortSignal): Promise<Blob> {
    const key = `${lang}\u0000${text}`
    const hit = cacheable ? this.cache.get(key) : undefined
    if (hit) return hit
    const r = await this.send(text, lang, signal)
    this.lastLatencyMs ??= r.latencyMs
    if (cacheable) {
      if (this.cache.size >= CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(key, r.audio)
    }
    return r.audio
  }

  /**
   * One shared <audio> element. Safari (macOS and iOS) only lets audio start
   * inside a user gesture, but Vaani's replies arrive ~1.5 s after the click.
   * unlock() plays a tiny silent clip on this element *during* the gesture;
   * later replies reuse the same, now-unlocked element, so they are allowed.
   */
  private el: HTMLAudioElement | null = null
  private silentUrl: string | null = null

  private element(): HTMLAudioElement | null {
    if (typeof Audio === 'undefined') return null
    this.el ??= new Audio()
    return this.el
  }

  /** Call synchronously inside a click/tap handler (Begin, mic, Yes/No, Send, Repeat). */
  unlock() {
    const el = this.element()
    if (!el || this.unlocked) return
    this.silentUrl ??= URL.createObjectURL(new Blob([SILENT_WAV as BlobPart], { type: 'audio/wav' }))
    el.src = this.silentUrl
    // Calling play() inside the gesture is what unlocks the element in Safari; the result doesn't matter.
    el.play().catch(() => {})
    this.unlocked = true
  }
  private unlocked = false

  private play(blob: Blob, ctrl: AbortController): Promise<SpeakResult> {
    const audio = this.element()
    if (!audio) return Promise.resolve('unavailable')
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob)
      let done = false
      const end = (r: SpeakResult) => {
        if (done) return
        done = true
        audio.onended = null
        audio.onerror = null
        URL.revokeObjectURL(url)
        ctrl.signal.removeEventListener('abort', onAbort)
        resolve(r)
      }
      const onAbort = () => {
        audio.pause()
        end('cancelled')
      }
      ctrl.signal.addEventListener('abort', onAbort)
      audio.onended = () => end('ended')
      audio.onerror = () => end('failed')
      audio.src = url
      audio.play().catch(() => end('failed')) // e.g. autoplay still blocked → reply shown as text with "Play again"
    })
  }

  /** Fetch chunk i+1 while chunk i plays; stop on the first failure or cancellation. */
  private async run(text: string, lang: Lang, cacheable: boolean) {
    const ctrl = new AbortController()
    this.ctrl = ctrl
    this.lastLatencyMs = null
    const chunks = chunkText(text)
    let next: Promise<Blob> | null = this.fetchChunk(chunks[0], lang, cacheable, ctrl.signal)
    try {
      for (let i = 0; i < chunks.length; i++) {
        const blob = await next!
        if (ctrl.signal.aborted) return
        next = i + 1 < chunks.length ? this.fetchChunk(chunks[i + 1], lang, cacheable, ctrl.signal) : null
        next?.catch(() => {}) // surfaced when awaited
        const r = await this.play(blob, ctrl)
        if (r !== 'ended') return this.settle(r)
      }
      this.settle('ended')
    } catch {
      if (!ctrl.signal.aborted) this.settle('failed')
    } finally {
      if (this.ctrl === ctrl) this.ctrl = null
    }
  }

  cancel() {
    this.ctrl?.abort()
    this.ctrl = null
    // Don't interrupt the silent unlock clip (it ends by itself in 50 ms); stop real replies only.
    if (this.el && this.el.src !== this.silentUrl) this.el.pause()
    this.settle('cancelled')
  }
}
