import { useState } from 'react'
import type { FieldDef, Lang } from '../domain/types'
import { readiness, type Event, type Session } from '../domain/session'
import { getForm } from '../domain/forms'
import { formatValue } from '../domain/format'
import { errorText } from '../domain/validation'
import { displayStatus, Icon, MicButton, Notice, StatusChip } from '../ui/components'
import { tr } from '../ui/strings'
import type { useVoice } from '../ui/useVoice'
import { TypedAnswer, VoiceStatus, type VoiceMode } from './Conversation'

type Voice = ReturnType<typeof useVoice>

export function Review({
  session,
  dispatch,
  voice,
  mode,
  onAnswer,
}: {
  session: Session
  dispatch: (e: Event) => void
  voice: Voice
  mode: VoiceMode
  onAnswer: (text: string, source: 'typed') => void
}) {
  const lang = session.lang
  const form = getForm(session.formId!)
  const r = readiness(session)
  const last = [...session.transcript].reverse().find((t) => t.role === 'vaani')
  const label = (id: string) => form.fields.find((f) => f.id === id)!.label[lang]
  const hasNonCriticalProvisional = form.fields.some((d) => !d.critical && session.fields[d.id].status === 'provisional')

  return (
    <div className="mx-auto max-w-4xl px-4 pt-2 pb-16 sm:px-6">
      <button
        className="btn-ghost -ml-3 inline-flex items-center gap-1.5 rounded-full text-sm"
        onClick={() => dispatch({ type: 'RESUME_INTERVIEW', now: Date.now() })}
        data-testid="resume-interview"
      >
        {Icon.back('size-4')} {tr('continueInterview', lang)}
      </button>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tr('reviewTitle', lang)}</h1>
      <p className="mt-2 max-w-2xl text-ink-2">{tr('reviewLead', lang)}</p>

      {/* Voice correction */}
      <section aria-label={tr('sayCorrection', lang)} className="card mt-6 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        {mode === 'ready' && (
          <MicButton state={voice.state} lang={lang} size="md" onPress={() => (voice.state === 'listening' ? voice.stopListening() : voice.startListening())} disabled={!voice.recognitionSupported} />
        )}
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="font-semibold">{tr('sayCorrection', lang)}</p>
            <p className="text-sm text-ink-3">{tr('correctionHint', lang)}</p>
          </div>
          {last && (
            <p lang={lang} className="rounded-xl bg-paper-2/70 px-4 py-2.5 text-[15px] text-ink-2" aria-live="polite" data-testid="vaani-prompt">
              <span className="font-semibold text-jade">Vaani: </span>
              {last.text}
            </p>
          )}
          {(voice.state === 'listening' || voice.state === 'processing') && voice.partial && (
            <p className="text-ink-2 italic" data-testid="partial">
              “{voice.partial}”
            </p>
          )}
          {session.awaiting && (
            <div className="flex gap-2">
              <button className="btn btn-secondary min-h-11 border-jade/50 text-sm text-jade" onClick={() => onAnswer(lang === 'en' ? 'yes' : lang === 'hi' ? 'हां' : 'ಹೌದು', 'typed')} data-testid="quick-yes">
                {Icon.check()} {tr('yes', lang)}
              </button>
              <button className="btn btn-secondary min-h-11 text-sm" onClick={() => onAnswer(lang === 'en' ? 'no' : lang === 'hi' ? 'नहीं' : 'ಇಲ್ಲ', 'typed')} data-testid="quick-no">
                {tr('no', lang)}
              </button>
            </div>
          )}
          <TypedAnswer lang={lang} onSubmit={(t) => onAnswer(t, 'typed')} label={tr('correctionHint', lang)} prominent={mode !== 'ready' || !!voice.error} />
          <VoiceStatus voice={voice} mode={mode} />
        </div>
      </section>

      {/* Readiness */}
      <div className="mt-6 space-y-2" data-testid="readiness">
        {r.missingRequired.length > 0 && (
          <Notice tone="error">
            <strong>{tr('missing', lang)}:</strong> {r.missingRequired.map(label).join(', ')}
          </Notice>
        )}
        {r.unconfirmed.length > 0 && (
          <Notice tone="warn">
            <strong>{tr('toConfirm', lang)}:</strong> {r.unconfirmed.map(label).join(', ')}
          </Notice>
        )}
        {r.ready && <Notice tone="ok">All values are confirmed. You can continue.</Notice>}
      </div>

      <ul className="card mt-4 divide-y divide-line" data-testid="review-list">
        {form.fields.map((def) => (
          <ReviewRow key={def.id} def={def} session={session} lang={lang} dispatch={dispatch} />
        ))}
      </ul>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <button className="btn btn-secondary" disabled={!hasNonCriticalProvisional} onClick={() => dispatch({ type: 'CONFIRM_ALL_NONCRITICAL' })} data-testid="confirm-rest">
          {tr('confirmRest', lang)}
        </button>
        <button className="btn btn-primary" disabled={!r.ready} onClick={() => dispatch({ type: 'PROCEED_TO_CONFIRMATION' })} data-testid="to-confirmation">
          {tr('continueConfirm', lang)} {Icon.arrow()}
        </button>
      </div>
    </div>
  )
}

function ReviewRow({ def, session, lang, dispatch }: { def: FieldDef; session: Session; lang: Lang; dispatch: (e: Event) => void }) {
  const f = session.fields[def.id]
  const st = displayStatus(session, def.id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(f.value ?? '')
  const prov = f.provenance
  const provText =
    prov?.kind === 'speech'
      ? `${tr('heardFrom', lang)}: “${prov.utterance}”`
      : prov?.kind === 'typed'
        ? `${tr('typedFrom', lang)}: “${prov.utterance}”`
        : prov?.kind === 'manual_edit'
          ? tr('editedBy', lang)
          : prov?.kind === 'system'
            ? `${tr('systemFrom', lang)}: ${prov.note}`
            : null
  const editable = def.type !== 'consent'
  const hintFormat = def.type === 'date' ? 'YYYY-MM-DD' : def.type === 'money' ? 'e.g. 80000' : def.type === 'phone' ? '10 digits' : def.type === 'year' ? '1–5' : ''

  return (
    <li className="px-5 py-4" data-field={def.id} data-status={st}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-3">
            {def.label[lang]}
            {def.critical && <span className="chip bg-marigold-50 text-marigold">{tr('mustConfirm', lang)}</span>}
          </p>
          {!editing && (
            <p className={`mt-1 text-lg break-words ${f.value ? 'font-semibold text-ink' : 'text-ink-3'}`} data-testid={`value-${def.id}`}>
              {f.value ? formatValue(def, f.value, lang) : '—'}
              {f.value && lang !== 'en' && formatValue(def, f.value, 'en') !== formatValue(def, f.value, lang) && (
                <span className="ml-2 text-sm font-normal text-ink-3">({formatValue(def, f.value, 'en')})</span>
              )}
            </p>
          )}
          {f.previous && f.value && !editing && (
            <p className="text-xs text-ink-3">
              {tr('previously', lang)}: <s>{formatValue(def, f.previous, lang)}</s>
            </p>
          )}
          {provText && !editing && <p className="mt-1 text-xs break-words text-ink-3">{provText}</p>}
          {f.errors.map((e) => (
            <p key={e} className="mt-1 text-sm font-medium text-vermilion" role="alert">
              {errorText(e, lang)}
            </p>
          ))}
          {editing && (
            <form
              className="mt-2 flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault()
                dispatch({ type: 'EDIT_FIELD', fieldId: def.id, value: draft, now: Date.now() })
                setEditing(false)
              }}
            >
              <label className="sr-only" htmlFor={`edit-${def.id}`}>
                {def.label[lang]}
              </label>
              <input id={`edit-${def.id}`} className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={hintFormat} autoFocus data-testid={`edit-input-${def.id}`} />
              <div className="flex gap-2">
                <button className="btn btn-primary min-h-12" type="submit">
                  {tr('save', lang)}
                </button>
                <button className="btn btn-ghost min-h-12" type="button" onClick={() => setEditing(false)}>
                  {tr('cancel', lang)}
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <StatusChip status={st} lang={lang} />
          {!editing && (
            <div className="flex gap-1">
              {editable && (
                <button
                  className="btn-ghost inline-flex items-center gap-1 rounded-full text-sm"
                  onClick={() => {
                    setDraft(f.value ?? '')
                    setEditing(true)
                  }}
                  aria-label={`${tr('edit', lang)}: ${def.label[lang]}`}
                  data-testid={`edit-${def.id}`}
                >
                  {Icon.pencil()} {tr('edit', lang)}
                </button>
              )}
              {f.value && f.status === 'provisional' && !f.errors.length && (
                <button
                  className="btn btn-primary min-h-10 px-4 text-sm"
                  onClick={() => dispatch({ type: 'CONFIRM_FIELD', fieldId: def.id })}
                  aria-label={`${tr('confirm', lang)}: ${def.label[lang]}`}
                  data-testid={`confirm-${def.id}`}
                >
                  {Icon.check()} {tr('confirm', lang)}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
