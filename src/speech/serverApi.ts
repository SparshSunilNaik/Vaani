/**
 * Client for Vaani's own narrowly-scoped speech endpoints (Cloudflare Pages
 * Functions). The browser never talks to Smallest.ai directly and never sees
 * the API key; it only holds an optional access token the owner hands out.
 */
import type { Lang } from '../domain/types'

export const ACCESS_KEY = 'vaani.speechAccess.v1'

export interface SpeechConfig {
  stt: { available: boolean; provider: string; model: string; reason?: string }
  tts: { available: boolean; provider: string; model: string; voices: Partial<Record<Lang, string>>; reason?: string }
  requiresAccessToken: boolean
  limits: { maxAudioMs: number; maxTextChars: number }
}

export type ServerErrorCode =
  | 'paid_speech_disabled'
  | 'access_denied'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'upstream_auth'
  | 'upstream_rate_limited'
  | 'upstream_timeout'
  | 'upstream_error'
  | 'audio_too_long'
  | 'audio_too_short'
  | 'text_too_long'
  | 'network'
  | 'bad_response'
  | 'unavailable'
  | string

export class SpeechServerError extends Error {
  constructor(public code: ServerErrorCode) {
    super(code)
  }
}

export function getAccessToken(): string {
  try {
    return localStorage.getItem(ACCESS_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setAccessToken(t: string) {
  try {
    if (t) localStorage.setItem(ACCESS_KEY, t)
    else localStorage.removeItem(ACCESS_KEY)
  } catch {
    /* ignore */
  }
}

const BASE = '/api/speech'

async function call(path: string, init: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), timeoutMs)
  const onAbort = () => ctrl.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: ctrl.signal, headers: { ...(init.headers ?? {}), 'x-vaani-access': getAccessToken() } })
    if (!res.ok) {
      let code: string = res.status === 404 ? 'unavailable' : 'upstream_error'
      try {
        const b = await res.json()
        if (typeof b?.error === 'string') code = b.error
      } catch {
        /* non-JSON (e.g. static host without functions) */
      }
      throw new SpeechServerError(code)
    }
    return res
  } catch (e) {
    if (e instanceof SpeechServerError) throw e
    if (signal?.aborted) throw new SpeechServerError('cancelled')
    if ((e as Error)?.name === 'TimeoutError' || ctrl.signal.reason?.name === 'TimeoutError') throw new SpeechServerError('upstream_timeout')
    throw new SpeechServerError('network')
  } finally {
    clearTimeout(t)
    signal?.removeEventListener('abort', onAbort)
  }
}

export async function fetchSpeechConfig(): Promise<SpeechConfig | null> {
  try {
    const res = await call('/config', { method: 'GET' }, 5000)
    const b = await res.json()
    if (typeof b?.stt?.available !== 'boolean' || typeof b?.tts?.available !== 'boolean') return null
    return b as SpeechConfig
  } catch {
    return null // static hosting / functions unavailable → voice unavailable, typing mode
  }
}

export interface TranscriptResult {
  text: string
  language: string | null
  latencyMs: number
}

/** Validate an untrusted transcription response. */
export function parseTranscript(body: unknown): { text: string; language: string | null } {
  const b = body as Record<string, unknown> | null
  if (!b || typeof b.text !== 'string') throw new SpeechServerError('bad_response')
  return { text: b.text.slice(0, 2000).trim(), language: typeof b.language === 'string' ? b.language : null }
}

export async function transcribe(wav: Uint8Array, lang: Lang, signal?: AbortSignal): Promise<TranscriptResult> {
  const t0 = performance.now()
  const res = await call(`/stt?lang=${lang}`, { method: 'POST', body: wav as BodyInit, headers: { 'content-type': 'audio/wav' } }, 25000, signal)
  const parsed = parseTranscript(await res.json().catch(() => null))
  return { ...parsed, latencyMs: Math.round(performance.now() - t0) }
}

export async function synthesize(text: string, lang: Lang, signal?: AbortSignal): Promise<{ audio: Blob; latencyMs: number }> {
  const t0 = performance.now()
  const res = await call('/tts', { method: 'POST', body: JSON.stringify({ text, lang }), headers: { 'content-type': 'application/json' } }, 20000, signal)
  const type = res.headers.get('content-type') ?? ''
  if (!type.startsWith('audio/')) throw new SpeechServerError('bad_response')
  const audio = await res.blob()
  if (audio.size < 100) throw new SpeechServerError('bad_response')
  return { audio, latencyMs: Math.round(performance.now() - t0) }
}
