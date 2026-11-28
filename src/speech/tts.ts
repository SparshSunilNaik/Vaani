/**
 * Speech synthesis providers.
 *
 * - BrowserTTS: window.speechSynthesis (existing behaviour, credential-free).
 * - LightningTTS: Smallest.ai Lightning v3.1 Pro via Vaani's /api/speech/tts.
 *
 * Only one utterance plays at a time; cancel() stops playback immediately.
 * LightningTTS caches audio in memory ONLY for static, non-personal prompts
 * (question texts, fixed phrases). Read-backs containing the user's data are
 * never cached or persisted.
 */
import type { Lang } from '../domain/types'
import { cancelSpeech, speak as browserSpeak, voiceFor } from './synth'
import { synthesize } from './serverApi'

export type SpeakResult = 'ended' | 'cancelled' | 'unavailable' | 'failed'

export interface SpeechSynthesisProvider {
  readonly kind: 'browser' | 'lightning'
  available(lang: Lang): boolean
  speak(text: string, lang: Lang, opts?: { cacheable?: boolean }): { done: Promise<SpeakResult> }
  cancel(): void
}

export class BrowserTTS implements SpeechSynthesisProvider {
  readonly kind = 'browser' as const
  available(lang: Lang) {
    return voiceFor(lang) !== null
  }
  speak(text: string, lang: Lang) {
    return browserSpeak(text, lang)
  }
  cancel() {
    cancelSpeech()
  }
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
  private audio: HTMLAudioElement | null = null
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

  private play(blob: Blob, ctrl: AbortController): Promise<SpeakResult> {
    if (typeof Audio === 'undefined') return Promise.resolve('unavailable')
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      this.audio = audio
      const end = (r: SpeakResult) => {
        URL.revokeObjectURL(url)
        if (this.audio === audio) this.audio = null
        ctrl.signal.removeEventListener('abort', onAbort)
        resolve(r)
      }
      const onAbort = () => end('cancelled')
      ctrl.signal.addEventListener('abort', onAbort)
      audio.onended = () => end('ended')
      audio.onerror = () => end('failed')
      audio.play().catch(() => end('failed')) // e.g. autoplay blocked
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
    if (this.audio) {
      this.audio.pause()
      this.audio.src = ''
      this.audio = null
    }
    this.settle('cancelled')
  }
}
