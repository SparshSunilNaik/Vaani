/**
 * POST /api/speech/stt?lang=en|hi|kn   body: audio/wav (PCM 16 kHz mono 16-bit, ≤ 30 s)
 * → { text, language, provider }
 *
 * Access-controlled, size/duration-validated, quota-reserved before the paid
 * call, refunded if the upstream rejects without billing. Audio is never stored.
 */
import type { Ctx } from '../../_lib/env'
import { HttpError, json } from '../../_lib/http'
import { clientId, requirePaidAccess, requireSameOrigin } from '../../_lib/guard'
import { handle } from '../../_lib/handler'
import { refund, reserve } from '../../_lib/quota'
import { estimateSttMicroUsd, LANGS, STT_ROUTE, transcribeBatch, transcribeStream, type Lang } from '../../_lib/smallest'
import { inspectWav, MAX_AUDIO_BYTES } from '../../_lib/wav'

export const onRequestPost = handle('stt', async ({ request, env }: Ctx) => {
  requireSameOrigin(request)
  requirePaidAccess(request, env)
  const lang = new URL(request.url).searchParams.get('lang') as Lang
  if (!LANGS.includes(lang)) throw new HttpError('unsupported_language')
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim()
  if (type !== 'audio/wav' && type !== 'audio/x-wav') throw new HttpError('unsupported_media')
  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > MAX_AUDIO_BYTES) throw new HttpError('payload_too_large')
  const bytes = new Uint8Array(await request.arrayBuffer())
  const info = inspectWav(bytes)

  const r = await reserve(env, await clientId(request), estimateSttMicroUsd(info.durationMs))
  const route = STT_ROUTE[lang]
  let text: string
  try {
    text =
      route.mode === 'batch'
        ? await transcribeBatch(env.SMALLEST_API_KEY!, bytes, route.language)
        : await transcribeStream(env.SMALLEST_API_KEY!, bytes.subarray(44), route.language)
  } catch (e) {
    if (e instanceof HttpError && (e.code === 'upstream_auth' || e.code === 'upstream_rate_limited')) await refund(env, r)
    throw e
  }
  return json({ text: text.trim(), language: lang, provider: 'smallest.ai/pulse', mode: route.mode })
})

export const onRequest = handle('stt', async () => {
  throw new HttpError('method_not_allowed')
})
