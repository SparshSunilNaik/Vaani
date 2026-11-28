/**
 * Minimal Smallest.ai client for Cloudflare Workers (fetch + WebSocket only).
 * Docs verified 2026-11-28: https://docs.smallest.ai/
 *
 * - Pulse pre-recorded:  POST https://api.smallest.ai/waves/v1/stt/?model=pulse&language=en|hi
 *                        body = raw audio bytes (application/octet-stream) → { transcription }
 *   (Kannada is NOT available pre-recorded.)
 * - Pulse streaming:     wss://api.india.smallest.ai/waves/v1/stt/live?model=pulse&language=kn
 *                        linear16 16 kHz mono frames, then {"type":"close_stream"};
 *                        messages {type:"transcription", transcript, is_final, is_last}
 *   (Kannada is India-region only, so the India host is pinned.)
 * - Lightning v3.1 Pro:  POST https://api.smallest.ai/waves/v1/tts
 *                        { text, voice_id, model:"lightning_v3.1_pro", language, sample_rate, output_format }
 */
import { HttpError } from './http'

export const STT_MODEL = 'pulse'
export const TTS_MODEL = 'lightning_v3.1_pro'
const API = 'https://api.smallest.ai/waves/v1'
const INDIA_STREAM = 'https://api.india.smallest.ai/waves/v1/stt/live'

export type Lang = 'en' | 'hi' | 'kn'
export const LANGS: Lang[] = ['en', 'hi', 'kn']

/** Recognition route and Pulse language code per Vaani language. */
export const STT_ROUTE: Record<Lang, { mode: 'batch' | 'stream'; language: string }> = {
  en: { mode: 'batch', language: 'en' },
  hi: { mode: 'batch', language: 'hi' }, // Hindi + English code-switching
  kn: { mode: 'stream', language: 'kn' },
}

/** Voices verified against GET /waves/v1/lightning-v3.1-pro/get_voices on 2026-11-28. */
export const TTS_VOICE: Record<Lang, { voice: string; language: string }> = {
  en: { voice: 'meher', language: 'en' },
  hi: { voice: 'meher', language: 'hi' },
  kn: { voice: 'deepashri', language: 'kn' },
}

/** Published pay-as-you-go prices (smallest.ai/pricing/models, 2026-11-28). Used only for conservative estimates. */
export const PRICE = { sttPerMinUsd: 0.004, ttsPer10kCharsUsd: 0.195 }

export function estimateSttMicroUsd(durationMs: number) {
  return Math.ceil((Math.ceil(durationMs / 1000) / 60) * PRICE.sttPerMinUsd * 1e6)
}
export function estimateTtsMicroUsd(chars: number) {
  return Math.ceil((chars / 10000) * PRICE.ttsPer10kCharsUsd * 1e6)
}

export interface FetchLike {
  (input: string, init?: RequestInit): Promise<Response>
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** One attempt + at most one retry on 429/5xx/network, each with its own timeout. */
async function callWithRetry(doFetch: FetchLike, url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  let last: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await doFetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) })
      if (res.ok) return res
      if (res.status === 401 || res.status === 403) throw new HttpError('upstream_auth')
      if (res.status === 400 || res.status === 413 || res.status === 422) throw new HttpError('upstream_error', { status: res.status })
      if (res.status === 429 || res.status >= 500) {
        last = new HttpError(res.status === 429 ? 'upstream_rate_limited' : 'upstream_error', { status: res.status })
        if (attempt === 0) {
          await sleep(400)
          continue
        }
        throw last
      }
      throw new HttpError('upstream_error', { status: res.status })
    } catch (e) {
      if (e instanceof HttpError) throw e
      last = (e as Error)?.name === 'TimeoutError' ? new HttpError('upstream_timeout') : new HttpError('upstream_error')
      if (attempt === 0 && (e as Error)?.name !== 'TimeoutError') {
        await sleep(400)
        continue
      }
      throw last
    }
  }
  throw last
}

export async function transcribeBatch(key: string, wav: Uint8Array, language: string, doFetch: FetchLike = fetch): Promise<string> {
  const url = `${API}/stt/?model=${STT_MODEL}&language=${encodeURIComponent(language)}`
  const res = await callWithRetry(doFetch, url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/octet-stream' }, body: wav as BodyInit }, 20000)
  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new HttpError('upstream_error', { reason: 'bad_json' })
  }
  const t = (body as { transcription?: unknown })?.transcription
  if (typeof t !== 'string') throw new HttpError('upstream_error', { reason: 'bad_shape' })
  return t
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Stream a complete utterance over the Pulse WebSocket and collect final
 * transcripts. Uses the Workers outbound-WebSocket API (fetch + Upgrade).
 */
export async function transcribeStream(key: string, pcm: Uint8Array, language: string, doFetch: FetchLike = fetch, timeoutMs = 20000): Promise<string> {
  const url = `${INDIA_STREAM}?model=${STT_MODEL}&language=${encodeURIComponent(language)}&encoding=linear16&sample_rate=16000`
  let res: Response
  try {
    res = await doFetch(url, { headers: { Upgrade: 'websocket', Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) })
  } catch (e) {
    throw new HttpError((e as Error)?.name === 'TimeoutError' ? 'upstream_timeout' : 'upstream_error')
  }
  const ws: any = (res as any).webSocket
  if (!ws) {
    if (res.status === 401 || res.status === 403) throw new HttpError('upstream_auth')
    throw new HttpError('upstream_error', { status: res.status, reason: 'no_websocket' })
  }
  ws.accept()
  return await new Promise<string>((resolve, reject) => {
    const finals: string[] = []
    let settled = false
    const done = (fn: () => void) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        ws.close(1000)
      } catch {
        /* ignore */
      }
      fn()
    }
    const timer = setTimeout(() => done(() => reject(new HttpError('upstream_timeout'))), timeoutMs)
    ws.addEventListener('message', (ev: any) => {
      let m: any
      try {
        m = JSON.parse(typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data))
      } catch {
        return
      }
      if (m?.type === 'error') {
        const code = String(m.error_code ?? m.code ?? '')
        return done(() => reject(new HttpError(/auth|unauthor/i.test(code) ? 'upstream_auth' : 'upstream_error', { upstream: code.slice(0, 60) })))
      }
      if (m?.type === 'transcription' && m.is_final && typeof m.transcript === 'string' && m.transcript.trim()) finals.push(m.transcript.trim())
      if (m?.is_last) done(() => resolve(finals.join(' ')))
    })
    ws.addEventListener('close', () => done(() => resolve(finals.join(' '))))
    ws.addEventListener('error', () => done(() => reject(new HttpError('upstream_error', { reason: 'ws_error' }))))
    // Send PCM in 4096-byte frames, then ask the server to finish.
    for (let i = 0; i < pcm.length; i += 4096) ws.send(pcm.slice(i, i + 4096))
    ws.send(JSON.stringify({ type: 'close_stream' }))
  })
}

export async function synthesize(key: string, text: string, lang: Lang, doFetch: FetchLike = fetch): Promise<ArrayBuffer> {
  const v = TTS_VOICE[lang]
  const res = await callWithRetry(
    doFetch,
    `${API}/tts`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice_id: v.voice, model: TTS_MODEL, language: v.language, sample_rate: 24000, output_format: 'mp3', speed: 1 }),
    },
    15000,
  )
  const buf = await res.arrayBuffer()
  if (buf.byteLength < 200) throw new HttpError('upstream_error', { reason: 'empty_audio' })
  return buf
}
