/**
 * Speech synthesis wrapper around window.speechSynthesis.
 * Picks the best installed voice for a language and reports when none exists,
 * so the UI can say "text only" instead of pretending to speak Kannada.
 */
import type { Lang } from '../domain/types'
import { SPEECH_TAG } from '../domain/types'

export interface VoiceInfo {
  name: string
  lang: string
  local: boolean
}

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

let cached: SpeechSynthesisVoice[] = []

export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const s = synth()
  if (!s) return Promise.resolve([])
  const now = s.getVoices()
  if (now.length) {
    cached = now
    return Promise.resolve(now)
  }
  return new Promise((resolve) => {
    const done = () => {
      cached = s.getVoices()
      resolve(cached)
    }
    s.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
}

const PREFERRED: Record<Lang, RegExp[]> = {
  en: [/en-IN/i, /Rishi|Veena|Isha|India/i, /^en-GB/i, /^en/i],
  hi: [/Google हिन्दी/, /Lekha|Kiyara|Neel|Swara|Madhur/i, /^hi/i],
  kn: [/Soumya|Sapna|Gagan/i, /^kn/i],
}

export function pickVoice(lang: Lang, voices: SpeechSynthesisVoice[] = cached): SpeechSynthesisVoice | null {
  const tag = SPEECH_TAG[lang]
  const base = tag.split('-')[0]
  const candidates = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(base))
  if (!candidates.length) return null
  for (const re of PREFERRED[lang]) {
    const hit = candidates.find((v) => re.test(v.name) || re.test(v.lang))
    if (hit) return hit
  }
  return candidates[0]
}

export function voiceFor(lang: Lang): VoiceInfo | null {
  const v = pickVoice(lang)
  return v ? { name: v.name, lang: v.lang, local: v.localService } : null
}

export function synthSupported(): boolean {
  return synth() !== null
}

/** Speak text; resolves when finished, cancelled or failed. */
export function speak(text: string, lang: Lang, rate = 1): { done: Promise<'ended' | 'cancelled' | 'unavailable'> } {
  const s = synth()
  if (!s) return { done: Promise.resolve('unavailable') }
  const voice = pickVoice(lang)
  if (!voice) return { done: Promise.resolve('unavailable') }
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = rate
  const done = new Promise<'ended' | 'cancelled' | 'unavailable'>((resolve) => {
    let settled = false
    const finish = (r: 'ended' | 'cancelled') => {
      if (!settled) {
        settled = true
        clearInterval(keepAlive)
        resolve(r)
      }
    }
    u.onend = () => finish('ended')
    u.onerror = (e) => finish(e.error === 'interrupted' || e.error === 'canceled' ? 'cancelled' : 'ended')
    // Chrome stops long utterances after ~15 s unless nudged.
    const keepAlive = setInterval(() => {
      if (!s.speaking) return finish('ended')
      s.pause()
      s.resume()
    }, 10000)
  })
  s.speak(u)
  return { done }
}

export function cancelSpeech() {
  synth()?.cancel()
}
