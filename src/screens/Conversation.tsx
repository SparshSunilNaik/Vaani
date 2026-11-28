import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import { progress, type Session } from '../domain/session'
import { getForm } from '../domain/forms'
import { Icon, MicButton, Notice, PaperForm } from '../ui/components'
import { tr } from '../ui/strings'
import type { useVoice } from '../ui/useVoice'
import type { RecognizerErrorKind } from '../speech/recognizer'

type Voice = ReturnType<typeof useVoice>

export const ERROR_COPY: Record<RecognizerErrorKind, string> = {
  permission_denied: 'Microphone access was blocked. Allow the microphone for this site in your browser settings, then try again, or type your answer.',
  no_microphone: 'No microphone was found. Connect one and try again, or type your answer.',
  no_speech: 'I didn’t hear anything. Tap the microphone and speak, or type your answer.',
  network: 'Couldn’t reach the speech service. Check your internet connection and try again, or type your answer.',
  timeout: 'The speech service took too long to respond. Your answers are safe. Try again, or type your answer.',
  unsupported: 'This browser can’t record audio here. Use a recent Chrome, Edge or Safari over HTTPS, or type your answers.',
  failed: 'Something went wrong while listening. Your answers are safe. Try again, or type your answer.',
  service_unavailable: 'The speech service isn’t available right now. Your answers are safe. Try again in a moment, or type your answer.',
  quota_exceeded: 'Today’s voice allowance for this demo has been used up. Your answers are safe. Please type your answers.',
  access_denied: 'Voice needs a valid access code. Go back to the form step to enter it, or type your answer.',
}

const RETRYABLE: RecognizerErrorKind[] = ['no_speech', 'network', 'timeout', 'failed', 'service_unavailable', 'permission_denied', 'no_microphone']

export type VoiceMode = 'ready' | 'no-consent' | 'unavailable'

export function VoiceStatus({ voice, mode }: { voice: Voice; mode: VoiceMode }) {
  return (
    <div className="space-y-2">
      {voice.simulated && (
        <Notice tone="warn" role="status">
          <strong>Simulated speech input (automated test mode).</strong> Transcripts are injected by a test script, not captured from a microphone.
        </Notice>
      )}
      {mode === 'unavailable' && (
        <div data-testid="voice-unavailable">
          <Notice tone="info">Voice isn’t set up on this copy of Vaani. Type your answers below. Everything else, including the PDF, works the same.</Notice>
        </div>
      )}
      {mode === 'no-consent' && (
        <Notice tone="info">The microphone is off because voice wasn’t allowed on the form step. Go back to allow it, or type your answers below.</Notice>
      )}
      {voice.error && (
        <div data-testid="mic-error" className="space-y-2">
          <Notice tone={voice.error === 'no_speech' ? 'info' : 'error'} role="alert">
            {ERROR_COPY[voice.error]}
          </Notice>
          {RETRYABLE.includes(voice.error) && mode === 'ready' && (
            <button className="btn btn-secondary min-h-11 text-sm" onClick={voice.startListening} data-testid="mic-retry">
              {Icon.mic('size-4')} Try again
            </button>
          )}
        </div>
      )}
      {voice.ttsFailed && (
        <div data-testid="tts-error" className="flex flex-wrap items-center gap-2">
          <Notice tone="info">Vaani’s voice couldn’t be played for this reply. It’s shown as text above.</Notice>
          <button className="btn btn-secondary min-h-11 text-sm" onClick={voice.retrySpeak} data-testid="tts-retry">
            {Icon.speaker('size-4')} Play again
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Typed input: always available for accessibility and recovery, but tucked
 * behind "Type instead" while voice is working so it doesn't dominate.
 */
export function TypedAnswer({ lang, onSubmit, label, prominent }: { lang: Lang; onSubmit: (t: string) => void; label?: string; prominent: boolean }) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  if (!prominent && !open) {
    return (
      <button className="btn-ghost mx-auto flex items-center gap-1.5 rounded-full text-sm" onClick={() => setOpen(true)} data-testid="type-instead">
        ⌨ {tr('typeInstead', lang)}
      </button>
    )
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (text.trim()) {
          onSubmit(text.trim())
          setText('')
        }
      }}
    >
      <label className="sr-only" htmlFor="typed-answer">
        {label ?? tr('typeInstead', lang)}
      </label>
      <input
        id="typed-answer"
        className="input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={label ?? tr('typeInstead', lang)}
        autoComplete="off"
        lang={lang}
        autoFocus={open}
        data-testid="typed-input"
      />
      <button className="btn btn-secondary shrink-0 px-5" type="submit" data-testid="typed-send">
        {tr('send', lang)}
      </button>
    </form>
  )
}

export function Conversation({
  session,
  voice,
  mode,
  onAnswer,
  onReview,
  onBack,
  onRepeat,
  handsFree,
}: {
  handsFree?: React.ReactNode
  session: Session
  voice: Voice
  mode: VoiceMode
  onAnswer: (text: string, source: 'typed') => void
  onReview: () => void
  onBack: () => void
  onRepeat: () => void
}) {
  const lang = session.lang
  const form = getForm(session.formId!)
  const p = progress(session)
  const last = [...session.transcript].reverse().find((t) => t.role === 'vaani')
  // When Vaani spoke twice in a row (intro + question), show the earlier line as a lead-in.
  const n = session.transcript.length
  const lead = n >= 2 && session.transcript[n - 1].role === 'vaani' && session.transcript[n - 2].role === 'vaani' ? session.transcript[n - 2].text : null
  const promptSize = (last?.text.length ?? 0) > 160 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-[1.75rem]'
  const q = form.questions.find((x) => x.id === session.questionId)
  const active = session.awaiting?.kind === 'confirm' ? session.awaiting.fieldIds : session.awaiting?.kind === 'clarify' ? [session.awaiting.fieldId] : (q?.fields ?? [])
  const logRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [session.transcript.length])

  const onMic = () => {
    if (voice.state === 'listening') voice.stopListening()
    else voice.startListening()
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-2 pb-16 sm:px-6 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <button className="btn-ghost -ml-3 inline-flex items-center gap-1.5 rounded-full text-sm" onClick={onBack} data-testid="back-from-conversation">
            {Icon.back('size-4')} {tr('back', lang)}
          </button>
          <p className="text-sm text-ink-3" data-testid="progress">
            <strong className="text-ink">{p.done}</strong>/{p.total} {tr('confirmedOf', lang)}
          </p>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-jade transition-[width] duration-500" style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} />
        </div>

        {/* Vaani's current prompt */}
        <section aria-label="Vaani" className="card mt-6 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2.5">
              <span className={`grid size-9 place-items-center rounded-full bg-jade font-display text-lg font-semibold text-white ${voice.state === 'speaking' ? 'animate-breathe' : ''}`}>
                V
              </span>
              <span className="text-sm font-semibold text-ink-2">Vaani</span>
            </span>
            {voice.ttsAvailable && (
            <button className="btn-ghost inline-flex items-center gap-1.5 rounded-full text-sm" onClick={onRepeat} data-testid="repeat">
              {Icon.speaker('size-4')} {tr('repeat', lang)}
            </button>
            )}
          </div>
          {lead && (
            <p lang={lang} className="mt-4 text-[15px] text-ink-3">
              {lead}
            </p>
          )}
          <p lang={lang} className={`mt-3 font-display leading-snug text-ink ${promptSize}`} data-testid="vaani-prompt" aria-live="polite">
            {last?.text}
          </p>
        </section>

        {/* Microphone + live transcript */}
        <section aria-label="Your answer" className="mt-8 flex flex-col items-center">
          {mode === 'ready' && (
            <>
              <MicButton state={voice.state} lang={lang} onPress={onMic} disabled={!voice.recognitionSupported} />
              {voice.state === 'processing' && (
                <button className="btn-ghost mt-1 rounded-full text-sm" onClick={voice.cancelListening} data-testid="mic-cancel">
                  {tr('cancel', lang)}
                </button>
              )}
            </>
          )}
          {handsFree}
          <p lang={lang} className="mt-2 min-h-7 max-w-xl text-center text-lg text-ink-2 italic" data-testid="partial">
            {voice.state === 'listening' || voice.state === 'processing' ? voice.partial : ''}
          </p>
          {session.awaiting && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button className="btn btn-secondary min-h-12 border-jade/50 text-jade" onClick={() => onAnswer(lang === 'en' ? 'yes' : lang === 'hi' ? 'हां' : 'ಹೌದು', 'typed')} data-testid="quick-yes">
                {Icon.check()} {tr('yes', lang)}
              </button>
              <button className="btn btn-secondary min-h-12" onClick={() => onAnswer(lang === 'en' ? 'no' : lang === 'hi' ? 'नहीं' : 'ಇಲ್ಲ', 'typed')} data-testid="quick-no">
                {tr('no', lang)}
              </button>
            </div>
          )}
        </section>

        <div className="mt-8 space-y-3">
          <VoiceStatus voice={voice} mode={mode} />
          <TypedAnswer lang={lang} onSubmit={(t) => onAnswer(t, 'typed')} prominent={mode !== 'ready' || !!voice.error} />
        </div>

        <details className="group mt-8" open>
          <summary className="eyebrow cursor-pointer list-none select-none">
            {tr('transcript', lang)} <span className="text-ink-3/70 group-open:hidden">(+)</span>
          </summary>
          <ol ref={logRef} role="log" aria-live="off" className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1" data-testid="transcript">
            {session.transcript.map((t, i) => (
              <li key={i} className={`flex ${t.role === 'user' ? 'justify-end' : ''}`}>
                <div
                  lang={t.lang}
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[15px] ${t.role === 'user' ? 'rounded-br-md bg-jade text-white' : 'rounded-bl-md border border-line bg-card text-ink-2'}`}
                >
                  <span className="sr-only">{t.role === 'user' ? tr('you', lang) : 'Vaani'}: </span>
                  {t.text}
                  {t.role === 'user' && t.source && (
                    <span className="ml-2 align-middle text-[11px] text-white/70">{t.source === 'typed' ? '⌨' : t.source === 'simulated' ? 'sim' : '🎙'}</span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </details>
      </div>

      <aside aria-label="Form progress" className="lg:sticky lg:top-24 lg:self-start">
        <PaperForm form={form} session={session} lang={lang} activeFields={active} compact />
        <button className="btn btn-secondary mt-4 w-full" onClick={onReview} data-testid="go-review">
          {tr('goReview', lang)} {Icon.arrow()}
        </button>
      </aside>
    </div>
  )
}
