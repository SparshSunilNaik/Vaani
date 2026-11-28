/**
 * Voice pipeline controller (Smallest.ai only):
 *   mic capture → Pulse transcript → (caller) interpretation → reply → Lightning playback
 *
 * Guarantees:
 * - The microphone opens only on an explicit tap (or the opt-in hands-free
 *   setting), only after consent, and its state is always visible.
 * - Recognition never runs while Vaani is speaking: playback is stopped and
 *   given 300 ms to fall silent before capture starts, so Vaani's own voice
 *   is never recorded as an answer. Only one reply plays at a time.
 * - A failed transcription leaves the session untouched and offers retry or
 *   typing. A failed reply is still shown as text and can be retried.
 *   There is no fallback to any other speech engine.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import { SPEECH_TAG } from '../domain/types'
import { isSimulationRequested, SimulatedRecognizer, type Recognizer, type RecognizerErrorKind } from '../speech/recognizer'
import { PulseRecognizer } from '../speech/pulseRecognizer'
import { LightningTTS } from '../speech/tts'

export type MicState = 'idle' | 'listening' | 'processing' | 'speaking'

export interface VoiceOptions {
  lang: Lang
  /** Speech server configured AND user consented (or explicit test simulation). */
  micAllowed: boolean
  /** Speak replies at all (user setting) — only effective when voices are available. */
  ttsOn: boolean
  handsFree: boolean
  /** Languages the server's Lightning voice catalog covers (from /api/speech/config). */
  voices?: Partial<Record<Lang, string>>
  /** Consent to send reply text to the speech service. */
  ttsAllowed: boolean
  isCacheable?: (text: string, lang: Lang) => boolean
  onFinal: (text: string, source: 'speech' | 'simulated') => void
}

export function createRecognizer(): Recognizer {
  return isSimulationRequested() ? new SimulatedRecognizer() : new PulseRecognizer()
}

export function useVoice(opts: VoiceOptions) {
  const recognizer = useMemo(() => createRecognizer(), [])
  const voicesKey = JSON.stringify(opts.voices ?? {})
  const tts = useMemo(() => new LightningTTS(JSON.parse(voicesKey)), [voicesKey])
  const [state, setState] = useState<MicState>('idle')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<RecognizerErrorKind | null>(null)
  /** Text of the reply whose audio failed (shown as text; can be retried). */
  const [ttsFailed, setTtsFailed] = useState<string | null>(null)
  const [lastHeard, setLastHeard] = useState<string | null>(null)
  const optsRef = useRef(opts)
  optsRef.current = opts
  const stateRef = useRef(state)
  stateRef.current = state
  const speakToken = useRef(0)

  const stopPlayback = useCallback(() => {
    speakToken.current++
    tts.cancel()
  }, [tts])

  /** Unlock audio playback; call synchronously from click/tap handlers (Safari autoplay policy). */
  const unlockAudio = useCallback(() => tts.unlock(), [tts])

  const startListening = useCallback(() => {
    const o = optsRef.current
    tts.unlock()
    if (!o.micAllowed) return
    const interrupting = stateRef.current === 'speaking'
    if (interrupting) stopPlayback()
    setError(null)
    setPartial('')
    setState('listening')
    stateRef.current = 'listening'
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
          setLastHeard(t)
          optsRef.current.onFinal(t, recognizer.kind === 'simulated' ? 'simulated' : 'speech')
        },
        onError: (kind) => setError(kind),
        onEnd: () => setState((s) => (s === 'listening' || s === 'processing' ? 'idle' : s)),
      })
    }
    // After interrupting playback, let the speaker fall silent before recording.
    if (interrupting && recognizer.kind !== 'simulated') setTimeout(begin, 300)
    else begin()
  }, [recognizer, stopPlayback, tts])

  /** Tap while listening: send what was said so far. */
  const stopListening = useCallback(() => recognizer.stop(), [recognizer])

  /** Cancel listening/processing without sending anything. */
  const cancelListening = useCallback(() => {
    recognizer.abort()
    setPartial('')
    setState('idle')
  }, [recognizer])

  const ttsUsable = (o: VoiceOptions) => o.ttsOn && o.ttsAllowed && tts.available(o.lang)

  /** Speak a reply. Resolves after playback; may auto-start listening (hands-free). */
  const speak = useCallback(
    async (text: string) => {
      const o = optsRef.current
      recognizer.abort() // never record while Vaani speaks
      stopPlayback()
      const token = speakToken.current
      setTtsFailed(null)
      if (!ttsUsable(o)) {
        setState('idle')
        return
      }
      setState('speaking')
      const r = await tts.speak(text, o.lang, { cacheable: o.isCacheable?.(text, o.lang) ?? false }).done
      if (token !== speakToken.current) return
      setState('idle')
      if (r === 'failed' || r === 'unavailable') {
        setTtsFailed(text)
        return
      }
      if (r === 'ended' && optsRef.current.handsFree && optsRef.current.micAllowed) {
        setTimeout(() => {
          if (token === speakToken.current && stateRef.current === 'idle') startListening()
        }, 350)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recognizer, startListening, stopPlayback, tts],
  )

  const retrySpeak = useCallback(() => {
    tts.unlock()
    if (ttsFailed) void speak(ttsFailed)
  }, [ttsFailed, speak, tts])

  const interrupt = useCallback(() => {
    stopPlayback()
    setState((s) => (s === 'speaking' ? 'idle' : s))
  }, [stopPlayback])

  /** Call after a typed answer is processed so 'processing' does not stick. */
  const settle = useCallback(() => setState((s) => (s === 'processing' ? 'idle' : s)), [])

  useEffect(() => () => recognizer.abort(), [recognizer])
  useEffect(() => () => stopPlayback(), [stopPlayback])

  return {
    state,
    partial,
    error,
    lastHeard,
    clearError: () => setError(null),
    recognitionSupported: recognizer.supported,
    simulated: recognizer.kind === 'simulated',
    ttsAvailable: ttsUsable(opts),
    voicesConfigured: tts.available(opts.lang),
    ttsFailed,
    retrySpeak,
    unlockAudio,
    startListening,
    stopListening,
    cancelListening,
    speak,
    interrupt,
    settle,
  }
}
