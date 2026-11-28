import { describe, expect, it, vi } from 'vitest'
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { PulseRecognizer, mapServerError } from './pulseRecognizer'
import { chunkText, CHUNK_CHARS, LightningTTS } from './tts'
import { parseTranscript, SpeechServerError } from './serverApi'
import { createRecognizer } from '../ui/useVoice'
import { isStaticPrompt } from '../domain/staticPrompts'
import { scholarshipForm } from '../domain/forms'
import { say } from '../domain/messages'

describe('single speech provider', () => {
  it('uses Smallest.ai Pulse for recognition (simulation only when explicitly requested)', () => {
    expect(createRecognizer().kind).toBe('pulse')
  })
  it('has no browser-native speech code left in the app', () => {
    const root = resolve(__dirname, '../..')
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
    for (const f of walk(join(root, 'src')).filter((f) => !f.endsWith('.test.ts'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/webkitSpeechRecognition|speechSynthesis|SpeechSynthesisUtterance/)
    }
  })
})

describe('Pulse recognizer (server mocked)', () => {
  const wav = new Uint8Array(1000)
  it('delivers the transcript and reports the processing phase', async () => {
    const send = vi.fn(async () => ({ text: 'ನಮ್ಮ ತಂದೆ ರೈತರು', language: 'kn', latencyMs: 420 }))
    const r = new PulseRecognizer(send)
    const h = { onProcessing: vi.fn(), onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() }
    await r.upload(wav, 'kn', h)
    expect(send).toHaveBeenCalledWith(wav, 'kn', expect.any(AbortSignal))
    expect(h.onProcessing).toHaveBeenCalled()
    expect(h.onFinal).toHaveBeenCalledWith('ನಮ್ಮ ತಂದೆ ರೈತರು', null)
    expect(h.onEnd).toHaveBeenCalledTimes(1)
    expect(r.lastLatencyMs).toBe(420)
  })
  it.each([
    ['quota_exceeded', 'quota_exceeded'],
    ['rate_limited', 'quota_exceeded'],
    ['access_denied', 'access_denied'],
    ['upstream_auth', 'service_unavailable'],
    ['upstream_timeout', 'timeout'],
    ['paid_speech_disabled', 'service_unavailable'],
    ['network', 'network'],
  ])('maps server error %s to %s without falling back to another service', async (code, kind) => {
    const send = vi.fn(async () => {
      throw new SpeechServerError(code)
    })
    const h = { onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() }
    await new PulseRecognizer(send).upload(wav, 'en', h)
    expect(h.onError).toHaveBeenCalledWith(kind)
    expect(h.onFinal).not.toHaveBeenCalled()
    expect(mapServerError(code)).toBe(kind)
  })
  it('treats an empty transcript as no speech', async () => {
    const h = { onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() }
    await new PulseRecognizer(async () => ({ text: '', language: null, latencyMs: 1 })).upload(wav, 'en', h)
    expect(h.onError).toHaveBeenCalledWith('no_speech')
  })
  it('cancellation discards an in-flight result silently', async () => {
    let release!: () => void
    const send = vi.fn(() => new Promise<{ text: string; language: null; latencyMs: number }>((res) => (release = () => res({ text: 'late', language: null, latencyMs: 1 }))))
    const r = new PulseRecognizer(send)
    const h = { onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() }
    const p = r.upload(wav, 'en', h)
    r.abort()
    release()
    await p
    expect(h.onFinal).not.toHaveBeenCalled()
    expect(h.onEnd).not.toHaveBeenCalled()
  })
})

describe('response validation', () => {
  it('accepts only well-formed transcripts', () => {
    expect(parseTranscript({ text: '  hello ', language: 'en' })).toEqual({ text: 'hello', language: 'en' })
    expect(() => parseTranscript({ transcription: 'x' })).toThrow(SpeechServerError)
    expect(() => parseTranscript(null)).toThrow(SpeechServerError)
    expect(parseTranscript({ text: 'a'.repeat(5000) }).text.length).toBe(2000)
  })
})

describe('Lightning TTS provider (server mocked)', () => {
  const blob = () => ({ audio: new Blob([new Uint8Array(500)], { type: 'audio/mpeg' }), latencyMs: 900 })
  it('reports failure so the caller can show the reply as text and offer a retry', async () => {
    const t = new LightningTTS({ en: 'meher' }, async () => {
      throw new SpeechServerError('upstream_error')
    })
    expect(await t.speak('hello', 'en').done).toBe('failed')
  })
  it('is only available for languages the server has voices for', () => {
    const t = new LightningTTS({ en: 'meher', hi: 'meher' })
    expect(t.available('en')).toBe(true)
    expect(t.available('kn')).toBe(false)
  })
  it('caches only static prompts, never personal read-backs', async () => {
    const send = vi.fn(async () => blob())
    const t = new LightningTTS({ en: 'meher' }, send)
    await t.speak('What is your date of birth?', 'en', { cacheable: true }).done
    await t.speak('What is your date of birth?', 'en', { cacheable: true }).done
    expect(send).toHaveBeenCalledTimes(1)
    await t.speak("I've noted Full name: Ananya Rao. Is that correct?", 'en').done
    await t.speak("I've noted Full name: Ananya Rao. Is that correct?", 'en').done
    expect(send).toHaveBeenCalledTimes(3)
  })
  it('cancel() settles the pending utterance as cancelled (no overlapping playback)', async () => {
    const t = new LightningTTS({ en: 'meher' }, () => new Promise(() => {}))
    const first = t.speak('one', 'en').done
    t.speak('two', 'en') // starting a new utterance cancels the previous one
    expect(await first).toBe('cancelled')
  })
})

describe('TTS chunking', () => {
  it('keeps short replies whole and splits long ones at sentence boundaries within the limit', () => {
    expect(chunkText('What is your date of birth?')).toEqual(['What is your date of birth?'])
    const kn = `${scholarshipForm.questions[8].prompt.kn} ${say('intro', 'kn', { form: scholarshipForm.title.kn })}`
    const parts = chunkText(kn)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every((p) => p.length <= CHUNK_CHARS)).toBe(true)
    expect(parts.join(' ').replace(/\s+/g, ' ')).toBe(kn.replace(/\s+/g, ' ').trim())
  })
  it('hard-splits a single over-long sentence on spaces', () => {
    const parts = chunkText('word '.repeat(120).trim())
    expect(parts.every((p) => p.length <= CHUNK_CHARS)).toBe(true)
    expect(parts.join(' ').split(' ').length).toBe(120)
  })
  it('requests each chunk from the server', async () => {
    const send = vi.fn(async () => ({ audio: new Blob([new Uint8Array(500)]), latencyMs: 5 }))
    const text = 'One sentence here. '.repeat(30).trim()
    await new LightningTTS({ en: 'meher' }, send).speak(text, 'en').done
    expect(send.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect((send.mock.calls[0] as unknown as [string])[0].length).toBeLessThanOrEqual(CHUNK_CHARS)
  })
})

describe('static prompt detection (what may be cached)', () => {
  it('accepts question prompts and intro+question, rejects anything with user data', () => {
    expect(isStaticPrompt(scholarshipForm.questions[1].prompt.hi, 'hi')).toBe(true)
    expect(isStaticPrompt(`${say('confirmedNext', 'en')} ${scholarshipForm.questions[2].prompt.en}`, 'en')).toBe(true)
    expect(isStaticPrompt("I've noted Annual family income: ₹80,000. Is that correct?", 'en')).toBe(false)
    expect(isStaticPrompt(say('confirm', 'kn', { items: 'ಪೂರ್ಣ ಹೆಸರು: ಅನನ್ಯಾ' }), 'kn')).toBe(false)
  })
})

describe('secret isolation', () => {
  const root = resolve(__dirname, '../..')
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f)
      return statSync(p).isDirectory() ? files(p) : [p]
    })
  it('frontend code never references the API key, the provider host or VITE_ secrets', () => {
    for (const f of files(join(root, 'src')).filter((f) => !f.endsWith('.test.ts'))) {
      const s = readFileSync(f, 'utf8')
      expect(s, f).not.toMatch(/SMALLEST_API_KEY|api\.smallest\.ai|VITE_[A-Z_]*(KEY|TOKEN|SECRET)/)
    }
  })
  it('the built bundle (if present) contains no key-shaped strings', () => {
    const dist = join(root, 'dist')
    if (!existsSync(dist)) return
    for (const f of files(dist).filter((f) => /\.(js|html|css|json)$/.test(f))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/sk_[A-Za-z0-9]{20,}|SMALLEST_API_KEY|api\.smallest\.ai/)
    }
  })
  it('local secret files are git-ignored', () => {
    const gi = readFileSync(join(root, '.gitignore'), 'utf8')
    expect(gi).toMatch(/^\.dev\.vars$/m)
    expect(gi).toMatch(/^\.env$/m)
  })
})
