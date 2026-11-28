import { useState } from 'react'
import type { Lang } from '../domain/types'
import { LANGS } from '../domain/types'
import { LANG_META, tr } from '../ui/strings'
import { Icon } from '../ui/components'

const VOICE_NAME: Record<string, string> = { meher: 'Meher', deepashri: 'Deepashri' }

/**
 * `voices` comes from the speech server's config (null = still loading,
 * {} = voice not configured on this server).
 */
export function LanguageScreen({
  current,
  onChoose,
  onBack,
  voices,
}: {
  current: Lang
  onChoose: (l: Lang) => void
  onBack: () => void
  voices: Partial<Record<Lang, string>> | null
}) {
  const [selected, setSelected] = useState<Lang>(current)
  const choose = (l: Lang) => setSelected(l)

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 pb-16 sm:px-6">
      <button className="btn-ghost -ml-3 inline-flex items-center gap-1.5 rounded-full text-sm" onClick={onBack}>
        {Icon.back('size-4')} Home
      </button>
      <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
        Which language would you like to speak?
      </h1>
      <p className="mt-2 text-lg text-ink-3">
        <span lang="kn">ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಬಯಸುತ್ತೀರಿ?</span> · <span lang="hi">आप किस भाषा में बात करना चाहेंगे?</span>
      </p>
      <div role="radiogroup" aria-label="Conversation language" className="mt-8 grid gap-4 sm:grid-cols-3">
        {LANGS.map((l) => {
          const v = voices?.[l]
          const on = selected === l
          return (
            <button
              key={l}
              role="radio"
              aria-checked={on}
              onClick={() => choose(l)}
              data-testid={`lang-${l}`}
              className={`card group flex min-h-44 flex-col items-start p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift ${on ? 'ring-[3px] ring-jade' : ''}`}
            >
              <span className="flex w-full items-center justify-between">
                <span lang={l} className="font-display text-3xl font-semibold text-ink">
                  {LANG_META[l].native}
                </span>
                <span className={`grid size-7 place-items-center rounded-full border-2 ${on ? 'border-jade bg-jade text-white' : 'border-line-2'}`}>
                  {on && Icon.check('size-4')}
                </span>
              </span>
              <span className="mt-1 text-sm text-ink-3">{LANG_META[l].english}</span>
              <span lang={l} className="mt-3 text-[15px] text-ink-2">
                “{LANG_META[l].sample}”
              </span>
              <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-ink-2" data-testid={`lang-voice-${l}`}>
                <span className={v ? 'text-jade' : 'text-ink-3'}>{v ? Icon.check('size-3.5') : Icon.alert('size-3.5')}</span>
                {voices === null ? 'Checking voice…' : v ? `Speaks and listens · voice ${VOICE_NAME[v] ?? v}` : 'Voice not set up here, so you can type instead'}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-3">
          Mixing languages is fine, for example English words in a Kannada or Hindi sentence.
        </p>
        <button className="btn btn-primary" onClick={() => onChoose(selected)} data-testid="lang-continue">
          {tr('chooseForm', selected)} {Icon.arrow()}
        </button>
      </div>
    </div>
  )
}
