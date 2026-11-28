/**
 * Voice pipeline controller:
 *   capture → recognition → (caller) interpretation → structured update → spoken reply
 *
 * Providers are selectable: browser-native (default, credential-free) or
 * Smallest.ai (Pulse STT / Lightning v3.1 Pro TTS) through Vaani's server.
 *
 * Guarantees:
 * - The microphone only opens on an explicit user action (or the opt-in
 *   hands-free setting) and its state is always visible.
 * - Recognition never runs while Vaani is speaking; interrupting cancels
 *   playback first and waits briefly, so Vaani's voice is not captured.
 * - A failing premium provider never silently hands audio to a different
 *   external service. Premium TTS failure falls back to on-device/browser
 *   synthesis for that one utterance and says so.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import { SPEECH_TAG } from '../domain/types'
import { isSimulationRequested, SimulatedRecognizer, WebSpeechRecognizer, type Recognizer, type RecognizerErrorKind } from '../speech/recognizer'
import { PulseRecognizer } from '../speech/pulseRecognizer'
import { BrowserTTS, LightningTTS, type SpeechSynthesisProvider } from '../speech/tts'
import { loadVoices, synthSupported, voiceFor, type VoiceInfo } from '../speech/synth'

export type MicState = 'idle' | 'listening' | 'processing' | 'speaking'
export type SttProviderId = 'browser' | 'pulse'
export type TtsProviderId = 'browser' | 'lightning'

export interface VoiceOptions {
  lang: Lang
  micAllowed: boolean
  ttsOn: boolean
  handsFree: boolean
  stt: SttProviderId
  tts: TtsProviderId
  /** Languages the server's Lightning voice catalog covers (from /api/speech/config). */
  lightningVoices?: Partial<Record<Lang, string>>
  isCacheable?: (text: string, lang: Lang) => boolean
  onFinal: (text: string, source: 'speech' | 'simulated') => void
}

export function createRecognizerFor(stt: SttProviderId): Recognizer {
  if (isSimulationRequested()) return new SimulatedRecognizer()
  return stt === 'pulse' ? new PulseRecognizer() : new WebSpeechRecognizer()
}

export function useVoice(opts: VoiceOptions) {
  const recognizer = useMemo(() => createRecognizerFor(opts.stt), [opts.stt])
  const browserTts = useMemo(() => new BrowserTTS(), [])
  const voicesKey = JSON.stringify(opts.lightningVoices ?? {})
  const lightning = useMemo(() => new LightningTTS(JSON.parse(voicesKey)), [voicesKey])
  const [state, setState] = useState<MicState>('idle')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<RecognizerErrorKind | null>(null)
  const [ttsNotice, setTtsNotice] = useState<string | null>(null)
  const [voice, setVoice] = useState<VoiceInfo | null>(null)
  const [voicesLoaded, setVoicesLoaded] = useState(false)
  const [metrics, setMetrics] = useState<{ sttMs: number | null; ttsMs: number | null }>({ sttMs: null, ttsMs: null })
  const optsRef = useRef(opts)
  optsRef.current = opts
  const stateRef = useRef(state)
  stateRef.current = state
  const speakToken = useRef(0)

  const activeTts = (o: VoiceOptions): SpeechSynthesisProvider => (o.tts === 'lightning' && lightning.available(o.lang) ? lightning : browserTts)

  useEffect(() => {
    let alive = true
    loadVoices().then(() => {
      if (!alive) return
      setVoice(voiceFor(opts.lang))
      setVoicesLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [opts.lang])

  const stopPlayback = useCallback(() => {
    speakToken.current++
    lightning.cancel()
    browserTts.cancel()
  }, [lightning, browserTts])

  const startListening = useCallback(() => {
    const o = optsRef.current
    if (!o.micAllowed) return
    const interrupting = stateRef.current === 'speaking'
    if (interrupting) stopPlayback()
    setError(null)
    setPartial('')
    setState('listening')
    stateRef.current = 'listening'
    // After interrupting, give audio output a moment to fall silent so the
    // tail of Vaani's own voice is not captured as an answer.
    const begin = () => {
      if (stateRef.current !== 'listening') return
      recognizer.start(SPEECH_TAG[o.lang], {
        onPartial: (t) => setPartial(t),
        onProcessing: () => {
          setState('processing')
          setPartial('')
        },
        onFinal: (t) => {
          setState('processing')
          setPartial(t)
          if (recognizer instanceof PulseRecognizer) setMetrics((m) => ({ ...m, sttMs: recognizer.lastLatencyMs }))
          optsRef.current.onFinal(t, recognizer.kind === 'simulated' ? 'simulated' : 'speech')
        },
        onError: (kind) => setError(kind),
        onEnd: () => setState((s) => (s === 'listening' || (s === 'processing' && recognizer.kind === 'pulse') ? 'idle' : s)),
      })
    }
    if (interrupting && recognizer.kind !== 'simulated') setTimeout(begin, 300)
    else begin()
  }, [recognizer, stopPlayback])

  const stopListening = useCallback(() => {
    recognizer.stop()
    if (recognizer.kind !== 'pulse') setState((s) => (s === 'listening' ? 'idle' : s))
  }, [recognizer])

  /** Speak a reply. Resolves after speech ends; may auto-start listening (hands-free). */
  const speak = useCallback(
    async (text: string) => {
      const o = optsRef.current
      recognizer.abort()
      stopPlayback()
      const token = speakToken.current
      if (!o.ttsOn) {
        setState('idle')
        return
      }
      let provider = activeTts(o)
      if (!provider.available(o.lang)) {
        setState('idle')
        return
      }
      setState('speaking')
      let r = await provider.speak(text, o.lang, { cacheable: o.isCacheable?.(text, o.lang) ?? false }).done
      if (token !== speakToken.current) return
      if (provider.kind === 'lightning') {
        if (r === 'failed') {
          setTtsNotice('Premium voice unavailable for this reply. Using the device voice instead.')
          provider = browserTts
          if (provider.available(o.lang)) r = await provider.speak(text, o.lang).done
          if (token !== speakToken.current) return
        } else {
          setTtsNotice(null)
          setMetrics((m) => ({ ...m, ttsMs: lightning.lastLatencyMs }))
        }
      }
      setState('idle')
      if (r === 'ended' && optsRef.current.handsFree && optsRef.current.micAllowed) {
        setTimeout(() => {
          if (token === speakToken.current && stateRef.current === 'idle') startListening()
        }, 350)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recognizer, startListening, stopPlayback, lightning, browserTts],
  )

  const interrupt = useCallback(() => {
    stopPlayback()
    setState('idle')
  }, [stopPlayback])

  /** Call after a typed/simulated answer is processed so 'processing' does not stick. */
  const settle = useCallback(() => setState((s) => (s === 'processing' ? 'idle' : s)), [])

  useEffect(
    () => () => {
      recognizer.abort()
    },
    [recognizer],
  )
  useEffect(() => () => stopPlayback(), [stopPlayback])

  const ttsAvailable = opts.tts === 'lightning' && lightning.available(opts.lang) ? true : voice !== null
  return {
    state,
    partial,
    error,
    clearError: () => setError(null),
    recognitionSupported: recognizer.supported,
    recognizerKind: recognizer.kind,
    simulated: recognizer.kind === 'simulated',
    synthSupported: synthSupported() || opts.tts === 'lightning',
    ttsKind: activeTts(opts).kind,
    ttsAvailable,
    ttsNotice,
    metrics,
    voice,
    voicesLoaded,
    startListening,
    stopListening,
    speak,
    interrupt,
    settle,
  }
}
