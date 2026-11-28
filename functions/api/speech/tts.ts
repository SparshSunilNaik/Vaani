/**
 * POST /api/speech/tts  { text, lang }  → audio/mpeg
 *
 * Model and voice are fixed server-side per language; the client cannot pick
 * arbitrary voices/models. Text length is bounded; spend is reserved first.
 */
import type { Ctx } from '../../_lib/env'
import { HttpError, NO_STORE } from '../../_lib/http'
import { clientId, requirePaidAccess, requireSameOrigin } from '../../_lib/guard'
import { handle } from '../../_lib/handler'
import { refund, reserve } from '../../_lib/quota'
import { estimateTtsMicroUsd, LANGS, synthesize, type Lang } from '../../_lib/smallest'

export const MAX_TEXT_CHARS = 400
const MAX_BODY_BYTES = 4096

export const onRequestPost = handle('tts', async ({ request, env }: Ctx) => {
  requireSameOrigin(request)
  requirePaidAccess(request, env)
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) throw new HttpError('unsupported_media')
  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) throw new HttpError('payload_too_large')
  let body: { text?: unknown; lang?: unknown }
  try {
    body = JSON.parse(raw)
  } catch {
    throw new HttpError('bad_request')
  }
  const lang = body.lang as Lang
  if (!LANGS.includes(lang)) throw new HttpError('unsupported_language')
  if (typeof body.text !== 'string') throw new HttpError('bad_request')
  // Strip control characters; collapse whitespace.
  const text = body.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!text) throw new HttpError('bad_request')
  if ([...text].length > MAX_TEXT_CHARS) throw new HttpError('text_too_long')

  const r = await reserve(env, await clientId(request), estimateTtsMicroUsd([...text].length))
  let audio: ArrayBuffer
  try {
    audio = await synthesize(env.SMALLEST_API_KEY!, text, lang)
  } catch (e) {
    if (e instanceof HttpError && (e.code === 'upstream_auth' || e.code === 'upstream_rate_limited')) await refund(env, r)
    throw e
  }
  // Personal read-backs may be in this audio: never let shared caches keep it.
  return new Response(audio, { status: 200, headers: { 'content-type': 'audio/mpeg', ...NO_STORE } })
})

export const onRequest = handle('tts', async () => {
  throw new HttpError('method_not_allowed')
})
