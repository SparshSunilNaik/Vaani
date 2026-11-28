import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import { progress, type Session } from '../domain/session'
import { getForm } from '../domain/forms'
import { Icon, MicButton, Notice, PaperForm } from '../ui/components'
import { LANG_META, tr } from '../ui/strings'
import type { useVoice } from '../ui/useVoice'
import type { RecognizerErrorKind } from '../speech/recognizer'

type Voice = ReturnType<typeof useVoice>

export const ERROR_COPY: Record<RecognizerErrorKind, string> = {
  permission_denied: 'Microphone access was blocked. Allow the microphone in your browser’s site settings, or type your answer below.',
  no_microphone: 'No microphone was found. Connect one, or type your answer below.',
  no_speech: 'I didn’t hear anything. Tap the microphone and speak after the tone, or type your answer.',
  network: 'The browser’s speech service could not be reached (it needs an internet connection). You can type your answer below.',
  language_unsupported: 'This browser cannot recognise speech in the selected language. Try Chrome, switch language, or type your answer.',
  unsupported: 'This browser does not support speech recognition. Chrome or Edge on desktop or Android works best. You can type every answer below.',
  failed: 'Speech recognition stopped unexpectedly. Please try again, or type your answer.',
  service_unavailable: 'Smallest.ai speech recognition is unavailable right now. Your answers are safe. Try again, switch to browser speech below, or type your answer.',
  quota_exceeded: 'The premium speech allowance for today has been used up. Switch to browser speech below, or type your answer.',
  access_denied: 'Premium speech needs a valid access code. Enter it in the speech settings, switch to browser speech, or type your answer.',
}

export function VoiceStatus({ voice, lang, micAllowed }: { voice: Voice; lang: Lang; micAllowed: boolean }) {
  return (
    <div className="space-y-2">
      {voice.simulated && (
        <Notice tone="warn" role="status">
          <strong>Simulated speech input (automated test mode).</strong> Transcripts are injected by a test script, not captured from a microphone.
        </Notice>
      )}
      {!micAllowed && (
        <Notice tone="info">Voice input is off because you didn’t allow it on the previous step. Type your answers below, or go back to enable it.</Notice>
      )}
      {micAllowed && !voice.recognitionSupported && <Notice tone="warn">{ERROR_COPY.unsupported}</Notice>}
      {voice.error && (
        <div data-testid="mic-error">
          <Notice tone={voice.error === 'no_speech' ? 'info' : 'error'} role="alert">
            {ERROR_COPY[voice.error]}
          </Notice>
        </div>
      )}
      {voice.voicesLoaded && !voice.ttsAvailable && voice.synthSupported && (
        <Notice tone="info">{tr('textOnly', lang, { lang: LANG_META[lang].english })}</Notice>
      )}
      {voice.ttsNotice && <Notice tone="info">{voice.ttsNotice}</Notice>}
    </div>
  )
}

export function TypedAnswer({ lang, onSubmit, label }: { lang: Lang; onSubmit: (t: string) => void; label?: string }) {
  const [text, setText] = useState('')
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
  micAllowed,
  onAnswer,
  onReview,
  onBack,
  onRepeat,
  handsFree,
}: {
  handsFree?: React.ReactNode
  session: Session
  voice: Voice
  micAllowed: boolean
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
            <button className="btn-ghost inline-flex items-center gap-1.5 rounded-full text-sm" onClick={onRepeat} data-testid="repeat">
              {Icon.speaker('size-4')} {tr('repeat', lang)}
            </button>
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
          <MicButton state={voice.state} lang={lang} onPress={onMic} disabled={!micAllowed || (!voice.recognitionSupported && !voice.simulated)} />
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
          <VoiceStatus voice={voice} lang={lang} micAllowed={micAllowed} />
          <TypedAnswer lang={lang} onSubmit={(t) => onAnswer(t, 'typed')} />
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
