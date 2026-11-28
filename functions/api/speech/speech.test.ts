/**
 * Pages Functions tests with mocked upstream (no network, no credits).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { onRequestGet as config } from './config'
import { onRequestPost as stt } from './stt'
import { onRequestPost as tts } from './tts'
import type { Env, KVLike } from '../../_lib/env'
import { encodeWav } from '../../../src/speech/audio'

const KEY = 'sk_test_never_real_0000'
const TOKEN = 'access-token-1234'

function kv(): KVLike & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, get: async (k) => map.get(k) ?? null, put: async (k, v) => void map.set(k, v) }
}
/** In-memory stand-in for the QuotaLedger Durable Object's fetch protocol (workers/quota). */
function ledger() {
  const state = { day: new Map<string, number>(), lifetime: 0, reqs: new Map<string, number>(), calls: 0, down: false }
  const stub = {
    fetch: async (input: string | Request, init?: RequestInit) => {
      state.calls++
      if (state.down) throw new Error('DO unavailable')
      const url = new URL(typeof input === 'string' ? input : input.url)
      const b = JSON.parse(String(init?.body ?? '{}'))
      if (url.pathname === '/reserve') {
        const k = `${b.day}:${b.client}`
        if ((state.reqs.get(k) ?? 0) >= b.perClient) return Response.json({ ok: false, scope: 'client_daily' }, { status: 429 })
        if ((state.day.get(b.day) ?? 0) + b.microUsd > b.dailyCap) return Response.json({ ok: false, scope: 'daily' }, { status: 429 })
        if (state.lifetime + b.microUsd > b.lifetimeCap) return Response.json({ ok: false, scope: 'lifetime' }, { status: 429 })
        state.day.set(b.day, (state.day.get(b.day) ?? 0) + b.microUsd)
        state.lifetime += b.microUsd
        state.reqs.set(k, (state.reqs.get(k) ?? 0) + 1)
        return Response.json({ ok: true })
      }
      if (url.pathname === '/refund') {
        state.day.set(b.day, Math.max(0, (state.day.get(b.day) ?? 0) - b.microUsd))
        state.lifetime = Math.max(0, state.lifetime - b.microUsd)
        return Response.json({ ok: true })
      }
      return new Response('nf', { status: 404 })
    },
  }
  return { state, ns: { idFromName: (n: string) => n, get: () => stub } }
}
function env(over: Partial<Env> = {}, l = ledger()): Env {
  return { SMALLEST_API_KEY: KEY, VAANI_ACCESS_TOKEN: TOKEN, PAID_SPEECH_ENABLED: 'true', VAANI_QUOTA_DO: l.ns, ...over }
}
const wav = (sec: number) => encodeWav(new Float32Array(16000 * sec).fill(0.1))
function sttReq(body: Uint8Array, lang = 'en', headers: Record<string, string> = {}) {
  return new Request(`http://localhost/api/speech/stt?lang=${lang}`, {
    method: 'POST',
    body: body as BodyInit,
    headers: { 'content-type': 'audio/wav', 'x-vaani-access': TOKEN, ...headers },
  })
}
function ttsReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/speech/tts', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'x-vaani-access': TOKEN, ...headers },
  })
}
const call = async (fn: typeof stt, request: Request, e: Env) => {
  const res = await fn({ request, env: e })
  const text = await res.clone().text()
  return { res, text, body: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null }
}

afterEach(() => vi.unstubAllGlobals())

describe('GET /api/speech/config', () => {
  it.each([
    [{ PAID_SPEECH_ENABLED: undefined }, 'disabled'],
    [{ SMALLEST_API_KEY: undefined }, 'missing_key'],
    [{ VAANI_ACCESS_TOKEN: undefined }, 'missing_access_token'],
    [{ VAANI_QUOTA_DO: undefined }, 'missing_quota_store'],
    // KV alone is not a strict cap: refused unless explicitly opted in.
    [{ VAANI_QUOTA_DO: undefined, VAANI_QUOTA: kv() }, 'missing_quota_store'],
  ] as [Partial<Env>, string][])('reports paid speech unavailable when a protection is missing (%o)', async (over, reason) => {
    const { body } = await call(config, new Request('http://localhost/api/speech/config'), env(over))
    expect(body.stt).toMatchObject({ available: false, reason })
    expect(body.tts.voices).toEqual({})
  })
  it('never returns secrets', async () => {
    const { text, body } = await call(config, new Request('http://localhost/api/speech/config'), env())
    expect(body.stt.available).toBe(true)
    expect(text).not.toContain(KEY)
    expect(text).not.toContain(TOKEN)
  })
})

describe('POST /api/speech/stt', () => {
  it('requires the access token and same origin', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect((await call(stt, sttReq(wav(1), 'en', { 'x-vaani-access': 'wrong-token' }), env())).body.error).toBe('access_denied')
    expect((await call(stt, sttReq(wav(1), 'en', { origin: 'https://evil.example' }), env())).body.error).toBe('access_denied')
    expect((await call(stt, sttReq(wav(1)), env({ PAID_SPEECH_ENABLED: 'false' }))).res.status).toBe(503)
    expect(f).not.toHaveBeenCalled()
  })
  it('validates language, media type, format and duration before any paid call', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect((await call(stt, sttReq(wav(1), 'ta'), env())).body.error).toBe('unsupported_language')
    expect((await call(stt, sttReq(wav(1), 'en', { 'content-type': 'audio/webm' }), env())).body.error).toBe('unsupported_media')
    expect((await call(stt, sttReq(new Uint8Array(100)), env())).body.error).toBe('unsupported_media')
    expect((await call(stt, sttReq(encodeWav(new Float32Array(8000 * 2), 8000)), env())).body.error).toBe('unsupported_media')
    expect((await call(stt, sttReq(wav(0.1)), env())).body.error).toBe('audio_too_short')
    expect((await call(stt, sttReq(wav(31)), env())).res.status).toBe(413)
    expect(f).not.toHaveBeenCalled()
  })
  it('transcribes English via the pre-recorded endpoint with fixed model and language', async () => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ status: 'success', transcription: 'my name is ananya rao' }))
    vi.stubGlobal('fetch', f)
    const l = ledger()
    const e = env({}, l)
    const { res, body } = await call(stt, sttReq(wav(2)), e)
    expect(res.status).toBe(200)
    expect(body).toMatchObject({ text: 'my name is ananya rao', language: 'en', mode: 'batch' })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe('https://api.smallest.ai/waves/v1/stt/?model=pulse&language=en')
    expect((init!.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`)
    expect(res.headers.get('cache-control')).toBe('no-store')
    // spend was reserved in the atomic ledger before the upstream call
    expect(l.state.lifetime).toBeGreaterThan(0)
  })
  it('routes Kannada to the India-region streaming endpoint and collects finals', async () => {
    const sent: unknown[] = []
    const listeners: Record<string, (ev: { data?: string }) => void> = {}
    const ws = {
      accept: vi.fn(),
      send: (d: unknown) => {
        sent.push(d)
        if (typeof d === 'string' && d.includes('close_stream')) {
          listeners.message({ data: JSON.stringify({ type: 'transcription', transcript: 'ನಮ್ಮ ತಂದೆ ರೈತರು', is_final: true }) })
          listeners.message({ data: JSON.stringify({ type: 'transcription', transcript: 'ಆದಾಯ 80,000', is_final: true, is_last: true }) })
        }
      },
      close: vi.fn(),
      addEventListener: (t: string, fn: (ev: { data?: string }) => void) => (listeners[t] = fn),
    }
    const f = vi.fn(async () => Object.assign(new Response(null, { status: 200 }), { webSocket: ws }))
    vi.stubGlobal('fetch', f)
    const { body } = await call(stt, sttReq(wav(2), 'kn'), env())
    expect(body).toMatchObject({ text: 'ನಮ್ಮ ತಂದೆ ರೈತರು ಆದಾಯ 80,000', mode: 'stream' })
    expect(String((f.mock.calls[0] as unknown[])[0])).toMatch(/^https:\/\/api\.india\.smallest\.ai\/waves\/v1\/stt\/live\?model=pulse&language=kn&encoding=linear16&sample_rate=16000$/)
    expect(sent.filter((x) => x instanceof Uint8Array).length).toBeGreaterThan(1) // PCM frames (header stripped)
    expect(sent.at(-1)).toBe(JSON.stringify({ type: 'close_stream' }))
  })
  it('maps upstream auth failure to a safe error and refunds the reservation', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: ['Invalid API key sk_leak'] }), { status: 401 })))
    const l = ledger()
    const { res, text } = await call(stt, sttReq(wav(2)), env({}, l))
    expect(res.status).toBe(502)
    expect(JSON.parse(text)).toEqual({ error: 'upstream_auth' })
    expect(text).not.toContain('sk_')
    expect(l.state.lifetime).toBe(0)
  })
  it('retries a rate-limited upstream exactly once', async () => {
    const f = vi.fn(async () => new Response('slow down', { status: 429 }))
    vi.stubGlobal('fetch', f)
    const { body } = await call(stt, sttReq(wav(1)), env())
    expect(body.error).toBe('upstream_rate_limited')
    expect(f).toHaveBeenCalledTimes(2)
  })
  it('maps an upstream timeout without retrying', async () => {
    const f = vi.fn(async () => {
      throw new DOMException('timed out', 'TimeoutError')
    })
    vi.stubGlobal('fetch', f)
    expect((await call(stt, sttReq(wav(1)), env())).body.error).toBe('upstream_timeout')
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('rejects malformed upstream responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ unexpected: true })))
    expect((await call(stt, sttReq(wav(1)), env())).body.error).toBe('upstream_error')
  })
  it('enforces the persistent daily and lifetime budgets', async () => {
    const f = vi.fn(async () => Response.json({ transcription: 'ok' }))
    vi.stubGlobal('fetch', f)
    const e = env({ LIFETIME_BUDGET_USD: '0.0001' })
    expect((await call(stt, sttReq(wav(1)), e)).res.status).toBe(200) // ≈ $0.000067
    const { body } = await call(stt, sttReq(wav(1)), e)
    expect(body).toEqual({ error: 'quota_exceeded', scope: 'lifetime' })
    expect(f).toHaveBeenCalledTimes(1)
  })
  it('fails closed when the quota ledger is unreachable (no upstream call)', async () => {
    const f = vi.fn(async () => Response.json({ transcription: 'ok' }))
    vi.stubGlobal('fetch', f)
    const l = ledger()
    l.state.down = true
    const { res, body } = await call(stt, sttReq(wav(1)), env({}, l))
    expect(res.status).toBe(503)
    expect(body).toEqual({ error: 'paid_speech_disabled', reason: 'quota_unavailable' })
    expect(f).not.toHaveBeenCalled()
  })
  it('KV ledger still works when explicitly opted in (private testing)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ transcription: 'ok' })))
    const store = kv()
    const e = env({ VAANI_QUOTA_DO: undefined, VAANI_QUOTA: store, ALLOW_KV_QUOTA: 'true', LIFETIME_BUDGET_USD: '0.0001' })
    expect((await call(stt, sttReq(wav(1)), e)).res.status).toBe(200)
    expect(Number(store.map.get('spend:lifetime'))).toBeGreaterThan(0)
    expect((await call(stt, sttReq(wav(1)), e)).body).toEqual({ error: 'quota_exceeded', scope: 'lifetime' })
  })
  it('rate-limits a single client per day', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ transcription: 'ok' })))
    const e = env({ PER_CLIENT_DAILY_REQUESTS: '2' })
    await call(stt, sttReq(wav(1)), e)
    await call(stt, sttReq(wav(1)), e)
    expect((await call(stt, sttReq(wav(1)), e)).body).toEqual({ error: 'rate_limited', scope: 'client_daily' })
  })
})

describe('POST /api/speech/tts', () => {
  it('synthesises with the fixed Pro model and server-chosen voice, ignoring client voice/model', async () => {
    const f = vi.fn(async (_url: string, _init?: RequestInit) => new Response(new Uint8Array(4000), { status: 200 }))
    vi.stubGlobal('fetch', f)
    const { res } = await call(tts, ttsReq({ text: 'ನಿಮ್ಮ ಪೋಷಕರ ಉದ್ಯೋಗ ಏನು?', lang: 'kn', voice_id: 'someone-else', model: 'lightning_v3.1' }), env())
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('audio/mpeg')
    expect(res.headers.get('cache-control')).toBe('no-store')
    const sent = JSON.parse(String(f.mock.calls[0][1]!.body))
    expect(sent).toMatchObject({ model: 'lightning_v3.1_pro', voice_id: 'deepashri', language: 'kn', output_format: 'mp3' })
    expect(f.mock.calls[0][0]).toBe('https://api.smallest.ai/waves/v1/tts')
  })
  it('bounds and validates the text', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    expect((await call(tts, ttsReq({ text: 'a'.repeat(401), lang: 'en' }), env())).body.error).toBe('text_too_long')
    expect((await call(tts, ttsReq({ text: '   ', lang: 'en' }), env())).body.error).toBe('bad_request')
    expect((await call(tts, ttsReq({ text: 'hello', lang: 'fr' }), env())).body.error).toBe('unsupported_language')
    expect((await call(tts, ttsReq({ text: 'hello', lang: 'en' }, { 'x-vaani-access': '' }), env())).body.error).toBe('access_denied')
    expect(f).not.toHaveBeenCalled()
  })
  it('treats an empty audio body as an upstream error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(10), { status: 200 })))
    expect((await call(tts, ttsReq({ text: 'hello', lang: 'en' }), env())).body.error).toBe('upstream_error')
  })
})

describe('open voice access (VOICE_ACCESS=open)', () => {
  it('needs no access code when the atomic ledger is bound, and still enforces caps', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ transcription: 'ok' })))
    const e = env({ VOICE_ACCESS: 'open', VAANI_ACCESS_TOKEN: undefined, LIFETIME_BUDGET_USD: '0.0001' })
    const cfg = await call(config, new Request('http://localhost/api/speech/config'), e)
    expect(cfg.body).toMatchObject({ requiresAccessToken: false, stt: { available: true } })
    expect((await call(stt, sttReq(wav(1), 'en', { 'x-vaani-access': '' }), e)).res.status).toBe(200)
    expect((await call(stt, sttReq(wav(1), 'en', { 'x-vaani-access': '' }), e)).body).toEqual({ error: 'quota_exceeded', scope: 'lifetime' })
  })
  it('is refused without the atomic ledger (KV is never enough for open access)', async () => {
    const e = env({ VOICE_ACCESS: 'open', VAANI_ACCESS_TOKEN: undefined, VAANI_QUOTA_DO: undefined, VAANI_QUOTA: kv(), ALLOW_KV_QUOTA: 'true' })
    const cfg = await call(config, new Request('http://localhost/api/speech/config'), e)
    expect(cfg.body).toMatchObject({ requiresAccessToken: true, stt: { available: false, reason: 'missing_access_token' } })
  })
  it('still rejects cross-origin calls', async () => {
    const e = env({ VOICE_ACCESS: 'open' })
    expect((await call(stt, sttReq(wav(1), 'en', { origin: 'https://evil.example' }), e)).body.error).toBe('access_denied')
  })
})
