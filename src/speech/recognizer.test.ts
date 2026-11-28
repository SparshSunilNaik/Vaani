import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { END_SILENCE_MS, WebSpeechRecognizer, mapError } from './recognizer'

/* eslint-disable @typescript-eslint/no-explicit-any */
class FakeSR {
  static last: FakeSR | null = null
  lang = ''
  continuous = false
  interimResults = false
  maxAlternatives = 1
  onstart: any
  onresult: any
  onerror: any
  onend: any
  results: any[] = []
  stopped = false
  constructor() {
    FakeSR.last = this
  }
  start() {
    this.onstart?.()
  }
  stop() {
    this.stopped = true
    this.onend?.()
  }
  abort() {
    this.onend?.()
  }
  push(text: string, isFinal: boolean) {
    const r: any = [{ transcript: text, confidence: 0.9 }]
    r.isFinal = isFinal
    const resultIndex = this.results.length
    // Chrome replaces the trailing interim result with the finalised one.
    if (this.results.length && !this.results[this.results.length - 1].isFinal) this.results.pop()
    this.results.push(r)
    this.onresult?.({ resultIndex: Math.min(resultIndex, this.results.length - 1), results: this.results })
  }
}

describe('WebSpeechRecognizer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    ;(globalThis as any).window = { webkitSpeechRecognition: FakeSR }
  })
  afterEach(() => {
    vi.useRealTimers()
    delete (globalThis as any).window
  })

  it('reports unsupported when the API is missing', () => {
    ;(globalThis as any).window = {}
    const onError = vi.fn()
    new WebSpeechRecognizer().start('en-IN', { onError })
    expect(onError).toHaveBeenCalledWith('unsupported')
  })

  it('keeps listening across a natural pause and ends after silence', () => {
    const onFinal = vi.fn()
    new WebSpeechRecognizer().start('kn-IN', { onFinal })
    const sr = FakeSR.last!
    expect(sr.continuous).toBe(true)
    expect(sr.lang).toBe('kn-IN')
    sr.push('ನನ್ನ ಹೆಸರು', true)
    vi.advanceTimersByTime(END_SILENCE_MS - 200) // a pause shorter than the end-of-turn silence
    expect(sr.stopped).toBe(false)
    sr.push('ಅನನ್ಯಾ ರಾವ್', true)
    vi.advanceTimersByTime(END_SILENCE_MS + 10)
    expect(sr.stopped).toBe(true)
    expect(onFinal).toHaveBeenCalledWith('ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್', 0.9)
  })

  it('keeps an unfinalised interim result when the user taps stop', () => {
    const onFinal = vi.fn()
    const r = new WebSpeechRecognizer()
    r.start('en-IN', { onFinal })
    FakeSR.last!.push('my father is a farmer', false)
    r.stop()
    expect(onFinal).toHaveBeenCalledWith('my father is a farmer', null)
  })

  it('maps browser error codes to user-facing kinds', () => {
    expect(mapError('not-allowed')).toBe('permission_denied')
    expect(mapError('audio-capture')).toBe('no_microphone')
    expect(mapError('no-speech')).toBe('no_speech')
    expect(mapError('network')).toBe('network')
    expect(mapError('language-not-supported')).toBe('language_unsupported')
    expect(mapError('aborted')).toBeNull()
  })
})
