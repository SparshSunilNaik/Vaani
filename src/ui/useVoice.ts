/**
 * Voice pipeline controller:
 *   capture → recognition → (caller) interpretation → structured update → spoken reply
 *
 * Guarantees:
 * - The microphone only opens on an explicit user action (or the opt-in
 *   hands-free setting) and its state is always visible.
 * - Recognition never runs while Vaani is speaking, so synthesized speech
 *   cannot be captured as an answer. Tapping the mic while Vaani speaks
 *   cancels speech first (interruption), then listens.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import { SPEECH_TAG } from '../domain/types'
import { createRecognizer, type RecognizerErrorKind } from '../speech/recognizer'
import { cancelSpeech, loadVoices, speak as tts, synthSupported, voiceFor, type VoiceInfo } from '../speech/synth'

export type MicState = 'idle' | 'listening' | 'processing' | 'speaking'

export interface VoiceOptions {
  lang: Lang
  micAllowed: boolean
  ttsOn: boolean
  handsFree: boolean
  onFinal: (text: string, source: 'speech' | 'simulated') => void
}

export function useVoice(opts: VoiceOptions) {
  const recognizer = useMemo(() => createRecognizer(), [])
  const [state, setState] = useState<MicState>('idle')
  const [partial, setPartial] = useState('')
  const [error, setError] = useState<RecognizerErrorKind | null>(null)
  const [voice, setVoice] = useState<VoiceInfo | null>(null)
  const [voicesLoaded, setVoicesLoaded] = useState(false)
  const optsRef = useRef(opts)
  optsRef.current = opts
  const stateRef = useRef(state)
  stateRef.current = state
  const speakToken = useRef(0)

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

  const startListening = useCallback(() => {
    const o = optsRef.current
    if (!o.micAllowed) return
    const interrupting = stateRef.current === 'speaking'
    if (interrupting) {
      speakToken.current++
      cancelSpeech()
    }
    setError(null)
    setPartial('')
    setState('listening')
    stateRef.current = 'listening'
    // After interrupting, give the audio output a moment to fall silent so the
    // tail of Vaani's own (possibly network) voice is not captured as an answer.
    const begin = () => {
      if (stateRef.current !== 'listening') return
      recognizer.start(SPEECH_TAG[o.lang], {
      onPartial: (t) => setPartial(t),
      onFinal: (t) => {
        setState('processing')
        setPartial(t)
        optsRef.current.onFinal(t, recognizer.kind === 'simulated' ? 'simulated' : 'speech')
      },
      onError: (kind) => {
        setError(kind)
      },
      onEnd: () => {
        setState((s) => (s === 'listening' ? 'idle' : s))
      },
    })
    }
    if (interrupting && recognizer.kind !== 'simulated') setTimeout(begin, 300)
    else begin()
  }, [recognizer])

  const stopListening = useCallback(() => {
    recognizer.stop()
    setState((s) => (s === 'listening' ? 'idle' : s))
  }, [recognizer])

  /** Speak a reply. Resolves after speech ends; may auto-start listening (hands-free). */
  const speak = useCallback(
    async (text: string) => {
      const o = optsRef.current
      recognizer.abort()
      const token = ++speakToken.current
      if (!o.ttsOn || !voiceFor(o.lang)) {
        setState('idle')
        return
      }
      setState('speaking')
      const r = await tts(text, o.lang).done
      if (token !== speakToken.current) return
      setState('idle')
      if (r === 'ended' && optsRef.current.handsFree && optsRef.current.micAllowed) {
        // Small gap so the tail of our own audio is not captured.
        setTimeout(() => {
          if (token === speakToken.current && stateRef.current === 'idle') startListening()
        }, 350)
      }
    },
    [recognizer, startListening],
  )

  const interrupt = useCallback(() => {
    speakToken.current++
    cancelSpeech()
    setState('idle')
  }, [])

  /** Call after a typed/simulated answer is processed so 'processing' does not stick. */
  const settle = useCallback(() => setState((s) => (s === 'processing' ? 'idle' : s)), [])

  useEffect(
    () => () => {
      recognizer.abort()
      cancelSpeech()
    },
    [recognizer],
  )

  return {
    state,
    partial,
    error,
    clearError: () => setError(null),
    recognitionSupported: recognizer.supported,
    simulated: recognizer.kind === 'simulated',
    synthSupported: synthSupported(),
    voice,
    voicesLoaded,
    startListening,
    stopListening,
    speak,
    interrupt,
    settle,
  }
}
