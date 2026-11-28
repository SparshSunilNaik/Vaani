import { useEffect, useState } from 'react'
import type { Event, Session } from '../domain/session'
import { getForm } from '../domain/forms'
import { formatValue } from '../domain/format'
import { Icon, Notice } from '../ui/components'
import { tr } from '../ui/strings'
import { makePdfBlob, triggerDownload } from '../pdf/browser'

export function Confirmation({ session, dispatch, onExported }: { session: Session; dispatch: (e: Event) => void; onExported: (b: Blob) => void }) {
  const lang = session.lang
  const form = getForm(session.formId!)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const key = form.fields.filter((d) => d.critical || d.required)

  const generate = async () => {
    setBusy(true)
    setErr(null)
    try {
      const blob = await makePdfBlob(form, session.fields)
      onExported(blob)
      dispatch({ type: 'EXPORTED', now: Date.now() })
    } catch (e) {
      setErr(`Could not create the PDF: ${String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-2 pb-16 sm:px-6">
      <button className="btn-ghost -ml-3 inline-flex items-center gap-1.5 rounded-full text-sm" onClick={() => dispatch({ type: 'BACK', now: Date.now() })}>
        {Icon.back('size-4')} {tr('reviewTitle', lang)}
      </button>
      <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{tr('finalTitle', lang)}</h1>
      <p className="mt-2 text-ink-2">{tr('finalLead', lang)}</p>
      <dl className="card mt-6 grid gap-x-8 gap-y-5 p-6 sm:grid-cols-2" data-testid="final-summary">
        {key.map((d) => (
          <div key={d.id} className={d.critical ? '' : 'opacity-90'}>
            <dt className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-ink-3 uppercase">
              {d.critical && <span className="text-marigold">*</span>}
              {d.label[lang]}
            </dt>
            <dd className={`mt-1 break-words ${d.critical ? 'font-display text-2xl' : 'text-lg'} text-ink`}>{formatValue(d, session.fields[d.id].value, lang) || '—'}</dd>
          </div>
        ))}
      </dl>
      <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-jade/30 bg-jade-50/60 p-5">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-[var(--color-jade)]"
          checked={session.finalConsent}
          onChange={(e) => dispatch({ type: 'SET_FINAL_CONSENT', value: e.target.checked })}
          data-testid="final-consent"
        />
        <span className="font-semibold">{tr('finalConsent', lang)}</span>
      </label>
      <p className="mt-3 text-sm text-ink-3">{tr('noSubmit', lang)}</p>
      {err && (
        <div className="mt-4">
          <Notice tone="error" role="alert">
            {err}
          </Notice>
        </div>
      )}
      <button className="btn btn-primary mt-6 w-full text-lg sm:w-auto" disabled={!session.finalConsent || busy} onClick={generate} data-testid="generate">
        {Icon.doc()} {busy ? tr('generating', lang) : tr('generate', lang)}
      </button>
    </div>
  )
}

export function Complete({ session, blob, onRegenerate, onNew }: { session: Session; blob: Blob | null; onRegenerate: () => Promise<Blob>; onNew: () => void }) {
  const lang = session.lang
  const form = getForm(session.formId!)
  const [pdf, setPdf] = useState<Blob | null>(blob)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!pdf) onRegenerate().then(setPdf)
  }, [pdf, onRegenerate])
  useEffect(() => {
    if (!pdf) return
    const u = URL.createObjectURL(pdf)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [pdf])
  const name = `${form.id}-${(session.fields.fullName?.value ?? 'application').replace(/[^\wऀ-ॿಀ-೿]+/g, '-')}.pdf`

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 text-center sm:px-6">
      <span className="mx-auto grid size-20 animate-rise place-items-center rounded-full bg-jade text-white shadow-lift">{Icon.check('size-10')}</span>
      <h1 className="mt-6 text-4xl font-semibold">{tr('doneTitle', lang)}</h1>
      <p className="mx-auto mt-3 max-w-xl text-ink-2">
        {form.title[lang]}. Generated in this browser {session.exportedAt ? `at ${new Date(session.exportedAt).toLocaleTimeString()}` : ''}. It has not been sent anywhere.
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <button className="btn btn-primary text-lg" disabled={!pdf} onClick={() => pdf && triggerDownload(pdf, name)} data-testid="download">
          {Icon.download()} {tr('download', lang)}
        </button>
        {url && (
          <a className="btn btn-secondary" href={url} target="_blank" rel="noreferrer">
            {tr('openPdf', lang)}
          </a>
        )}
      </div>
      <section className="card mt-10 p-6 text-left">
        <h2 className="text-xl font-semibold">{tr('nextSteps', lang)}</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-ink-2">
          <li>Print the PDF and sign it by hand. Vaani never creates signatures.</li>
          <li>Attach the supporting documents your institution asks for (income certificate, marks card, ID).</li>
          <li>Submit it yourself through the official channel. This is a sample form and nothing has been submitted.</li>
        </ol>
      </section>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <button className="btn btn-ghost" onClick={onNew} data-testid="new-application">
          {tr('newApp', lang)}
        </button>
      </div>
    </div>
  )
}
