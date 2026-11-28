/** GET /api/speech/config — what premium speech is available. Never returns secrets. */
import type { Ctx } from '../../_lib/env'
import { json } from '../../_lib/http'
import { accessOpen, paidStatus } from '../../_lib/guard'
import { handle } from '../../_lib/handler'
import { STT_MODEL, TTS_MODEL, TTS_VOICE } from '../../_lib/smallest'
import { MAX_AUDIO_MS } from '../../_lib/wav'
import { MAX_TEXT_CHARS } from './tts'

export const onRequestGet = handle('config', async ({ env }: Ctx) => {
  const st = paidStatus(env)
  return json({
    stt: { available: st.enabled, provider: 'smallest.ai', model: `Pulse (${STT_MODEL})`, reason: st.reason },
    tts: {
      available: st.enabled,
      provider: 'smallest.ai',
      model: `Lightning v3.1 Pro (${TTS_MODEL})`,
      voices: st.enabled ? Object.fromEntries(Object.entries(TTS_VOICE).map(([l, v]) => [l, v.voice])) : {},
      reason: st.reason,
    },
    requiresAccessToken: !accessOpen(env),
    limits: { maxAudioMs: MAX_AUDIO_MS, maxTextChars: MAX_TEXT_CHARS },
  })
})
