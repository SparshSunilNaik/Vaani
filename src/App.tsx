import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession, loadSettings, saveSettings, clearAllLocalData, type Settings } from './ui/useSession'
import { useVoice } from './ui/useVoice'
import { Stepper, Wordmark } from './ui/components'
import { tr, LANG_META } from './ui/strings'
import { Home } from './screens/Home'
import { LanguageScreen } from './screens/Language'
import { DocumentScreen } from './screens/DocumentScreen'
import { Conversation, type VoiceMode } from './screens/Conversation'
import { Review } from './screens/Review'
import { Complete, Confirmation } from './screens/Finish'
import { FORMS, getForm } from './domain/forms'
import { LANGS, type Lang } from './domain/types'
import { makePdfBlob } from './pdf/browser'
import { fetchSpeechConfig, type SpeechConfig } from './speech/serverApi'
import { isStaticPrompt } from './domain/staticPrompts'
import { isSimulationRequested } from './speech/recognizer'

export default function App() {
  const [session, dispatch] = useSession()
  const [settings, setSettingsState] = useState<Settings>(loadSettings)
  const [pdf, setPdf] = useState<Blob | null>(null)
  const setSettings = (patch: Partial<Settings>) =>
    setSettingsState((s) => {
      const n = { ...s, ...patch }
      saveSettings(n)
      return n
    })
  const lang = session.lang
  const inConversation = session.stage === 'interview' || session.stage === 'review'

  const [speechConfig, setSpeechConfig] = useState<SpeechConfig | null>(null)
  const [configLoaded, setConfigLoaded] = useState(false)
  // Re-check voice availability on load AND each time the user reaches the Language/Form steps,
  // so a tab opened before voice was enabled (or while it was off) does not stay voiceless.
  const stageForConfig = session.stage === 'language' || session.stage === 'document' ? session.stage : 'other'
  useEffect(() => {
    let alive = true
    fetchSpeechConfig().then((c) => {
      if (!alive) return
      setSpeechConfig((prev) => c ?? prev)
      setConfigLoaded(true)
    })
    return () => {
      alive = false
    }
  }, [stageForConfig])
  // Smallest.ai is the only speech service. Voice needs a configured server AND consent.
  // (?simulate=1 is an explicitly labelled automated-test mode.)
  const simulated = isSimulationRequested()
  const speechAvailable = simulated || !!speechConfig?.stt.available
  const micAllowed = speechAvailable && settings.speechConsent
  const voiceMode: VoiceMode = !speechAvailable ? 'unavailable' : settings.speechConsent ? 'ready' : 'no-consent'

  const voice = useVoice({
    lang,
    micAllowed,
    voices: speechConfig?.tts.available ? speechConfig.tts.voices : {},
    ttsAllowed: settings.speechConsent,
    isCacheable: isStaticPrompt,
    ttsOn: settings.tts,
    handsFree: settings.handsFree && session.stage === 'interview',
    onFinal: (text, source) => dispatch({ type: 'UTTERANCE', text, source, now: Date.now() }),
  })

  // Speak each new Vaani turn (and only new ones) while in the conversation.
  const spoken = useRef(session.transcript.length)
  useEffect(() => {
    const t = session.transcript
    if (t.length < spoken.current) spoken.current = 0
    if (t.length > spoken.current) {
      const newTurns = t.slice(spoken.current)
      spoken.current = t.length
      const vaaniText = newTurns.filter((x) => x.role === 'vaani').map((x) => x.text).join(' ')
      if (vaaniText && inConversation) voice.speak(vaaniText)
      else voice.settle()
    }
  }, [session.transcript, inConversation, voice])

  // Ensure a form is selected when arriving at the document step.
  useEffect(() => {
    if (session.stage === 'document' && !session.formId) dispatch({ type: 'CHOOSE_FORM', formId: FORMS[0].id })
  }, [session.stage, session.formId, dispatch])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Move focus to the main heading on stage change (screen-reader + keyboard users).
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [session.stage])

  const answer = (text: string, source: 'typed') => {
    voice.unlockAudio()
    voice.interrupt()
    dispatch({ type: 'UTTERANCE', text, source, now: Date.now() })
  }

  const repeat = () => {
    voice.unlockAudio()
    const last = [...session.transcript].reverse().find((x) => x.role === 'vaani')
    if (last) voice.speak(last.text)
  }

  const clearSession = () => {
    if (!window.confirm('Clear this application and all saved answers from this browser?')) return
    voice.interrupt()
    clearAllLocalData()
    setSettingsState(loadSettings())
    setPdf(null)
    dispatch({ type: 'RESET' })
  }

  const regenerate = useCallback(async () => makePdfBlob(getForm(session.formId!), session.fields), [session.formId, session.fields])
  const resumable = session.stage === 'start' && session.formId !== null

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <button onClick={() => session.stage !== 'start' && window.confirm('Go to the home page? Your progress is saved in this browser.') && dispatch({ type: 'RESET' })} className="shrink-0 rounded-lg" aria-label="Vaani home">
            <Wordmark small />
          </button>
          <div className="hidden min-w-0 flex-1 md:block">{session.stage !== 'start' && <Stepper stage={session.stage} lang={lang} />}</div>
          <div className="ml-auto flex items-center gap-1">
            {inConversation && voice.voicesConfigured && settings.speechConsent && (
              <label className="btn-ghost inline-flex cursor-pointer items-center gap-2 rounded-full text-sm" title={tr('voiceOn', lang)}>
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--color-jade)]"
                  checked={settings.tts}
                  onChange={(e) => {
                    voice.unlockAudio()
                    setSettings({ tts: e.target.checked })
                  }}
                  data-testid="tts-toggle"
                />
                <span aria-hidden className="sm:hidden">🔊</span>
                <span className="sr-only sm:not-sr-only">{tr('voiceOn', lang)}</span>
              </label>
            )}
            {session.stage !== 'start' && session.stage !== 'language' && (
              <label className="sr-only" htmlFor="lang-switch">
                Language
              </label>
            )}
            {session.stage !== 'start' && session.stage !== 'language' && (
              <select
                id="lang-switch"
                value={lang}
                onChange={(e) => dispatch({ type: 'CHOOSE_LANGUAGE', lang: e.target.value as Lang })}
                className="min-h-11 rounded-full border border-line-2 bg-card px-3 text-sm font-semibold"
                disabled={session.stage !== 'document'}
                title={session.stage !== 'document' ? 'Language is fixed once the conversation starts' : undefined}
              >
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {LANG_META[l].native}
                  </option>
                ))}
              </select>
            )}
            {(session.stage !== 'start' || resumable) && (
              <button className="btn-ghost rounded-full text-sm" onClick={clearSession} data-testid="clear-session">
                {tr('clear', lang)}
              </button>
            )}
          </div>
        </div>
        {session.stage !== 'start' && (
          <div className="mx-auto max-w-6xl px-4 pb-3 sm:px-6 md:hidden">
            <Stepper stage={session.stage} lang={lang} />
          </div>
        )}
      </header>

      <main id="main" ref={mainRef} className="pt-6" data-stage={session.stage}>
        {session.stage === 'start' && (
          <Home
            onStart={() => dispatch({ type: 'START' })}
            resumable={resumable}
            onResume={() => {
              dispatch({ type: 'START' })
              dispatch({ type: 'CHOOSE_LANGUAGE', lang })
            }}
          />
        )}
        {session.stage === 'language' && (
          <LanguageScreen
            current={lang}
            voices={configLoaded ? (speechConfig?.tts.available ? speechConfig.tts.voices : {}) : null}
            onChoose={(l) => dispatch({ type: 'CHOOSE_LANGUAGE', lang: l })}
            onBack={() => dispatch({ type: 'BACK', now: Date.now() })}
          />
        )}
        {session.stage === 'document' && session.formId && (
          <DocumentScreen
            session={session}
            lang={lang}
            settings={settings}
            simulated={simulated}
            setSettings={setSettings}
            speechConfig={speechConfig}
            onChooseForm={(id) => dispatch({ type: 'CHOOSE_FORM', formId: id })}
            onBegin={() => {
              voice.unlockAudio() // inside the click, so Vaani may speak its opening question (Safari)
              dispatch({ type: 'BEGIN_INTERVIEW', now: Date.now() })
            }}
            onBack={() => dispatch({ type: 'BACK', now: Date.now() })}
          />
        )}
        {session.stage === 'interview' && (
          <>
            <Conversation
              handsFree={micAllowed ? <HandsFreeToggle lang={lang} on={settings.handsFree} disabled={false} onChange={(v) => setSettings({ handsFree: v })} /> : null}
              session={session}
              voice={voice}
              mode={voiceMode}
              onAnswer={answer}
              onReview={() => {
                voice.interrupt()
                dispatch({ type: 'GO_REVIEW', now: Date.now() })
              }}
              onBack={() => {
                voice.interrupt()
                dispatch({ type: 'BACK', now: Date.now() })
              }}
              onRepeat={repeat}
            />
          </>
        )}
        {session.stage === 'review' && <Review session={session} dispatch={dispatch} voice={voice} mode={voiceMode} onAnswer={answer} />}
        {session.stage === 'confirmation' && <Confirmation session={session} dispatch={dispatch} onExported={setPdf} />}
        {session.stage === 'export' && (
          <Complete
            session={session}
            blob={pdf}
            onRegenerate={regenerate}
            onNew={() => {
              setPdf(null)
              dispatch({ type: 'RESET' })
            }}
          />
        )}
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-ink-3 sm:px-6">
        Vaani prototype · sample forms only · built for “India Runs on Voice”. No audio is stored. Answers stay in this browser.
      </footer>
    </div>
  )
}

function HandsFreeToggle({ lang, on, disabled, onChange }: { lang: Lang; on: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex justify-center">
      <label className={`inline-flex min-h-11 items-center gap-2 text-sm text-ink-2 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
        <input type="checkbox" className="size-4 accent-[var(--color-jade)]" checked={on && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid="hands-free" />
        {tr('handsFree', lang)}
      </label>
    </div>
  )
}
