import { useRef, useState } from 'react'
import type { Lang } from '../domain/types'
import type { Session } from '../domain/session'
import { FORMS, getForm } from '../domain/forms'
import { Icon, Notice, PaperForm } from '../ui/components'
import { tr } from '../ui/strings'
import { blankTemplateBlob, identifyUpload, triggerDownload } from '../pdf/browser'
import type { Settings } from '../ui/useSession'
import type { SpeechConfig } from '../speech/serverApi'
import { SpeechSettingsPanel } from '../ui/SpeechSettings'

export function DocumentScreen({
  session,
  lang,
  voiceConsent,
  setVoiceConsent,
  onChooseForm,
  onBegin,
  onBack,
  settings,
  setSettings,
  speechConfig,
}: {
  settings: Settings
  setSettings: (p: Partial<Settings>) => void
  speechConfig: SpeechConfig | null
  session: Session
  lang: Lang
  voiceConsent: boolean
  setVoiceConsent: (v: boolean) => void
  onChooseForm: (id: string) => void
  onBegin: () => void
  onBack: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [upload, setUpload] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null)
  const formId = session.formId ?? FORMS[0].id
  const form = getForm(formId)

  const onFile = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const isPdf = bytes.length > 4 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-'
    const match = isPdf ? await identifyUpload(bytes, FORMS) : null
    if (match) {
      onChooseForm(match.id)
      setUpload({ tone: 'ok', text: `Recognised “${file.name}” as Vaani's supported template: ${match.title.en}.` })
    } else {
      setUpload({
        tone: 'warn',
        text: `“${file.name}” is not one of Vaani's supported templates. This prototype fills only its own sample forms. Understanding arbitrary documents is not supported yet. Please choose a sample form below.`,
      })
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-4 pb-16 sm:px-6 lg:grid-cols-[1fr_420px]">
      <div>
        <button className="btn-ghost -ml-3 inline-flex items-center gap-1.5 rounded-full text-sm" onClick={onBack}>
          {Icon.back('size-4')} {tr('back', lang)}
        </button>
        <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{tr('chooseForm', lang)}</h1>
        <div role="radiogroup" aria-label="Form" className="mt-6 grid gap-3">
          {FORMS.map((f, i) => {
            const on = f.id === formId
            return (
              <button
                key={f.id}
                role="radio"
                aria-checked={on}
                data-testid={`form-${f.id}`}
                onClick={() => onChooseForm(f.id)}
                className={`card flex items-start gap-4 p-5 text-left transition-shadow hover:shadow-lift ${on ? 'ring-[3px] ring-jade' : ''}`}
              >
                <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${on ? 'bg-jade text-white' : 'bg-paper-2 text-ink-2'}`}>{Icon.doc()}</span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold">{f.title[lang]}</span>
                    {i === 0 && <span className="chip bg-jade-50 text-jade">Primary demo</span>}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-3">
                    {f.subtitle[lang]} · {f.fields.length} {tr('fields', lang)}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-6 rounded-2xl border border-dashed border-line-2 p-5">
          <p className="font-semibold">Have the sample form as a PDF?</p>
          <p className="mt-1 text-sm text-ink-3">
            Upload a Vaani sample PDF and it will be recognised from its embedded template identifier. Other documents are not interpreted.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-secondary min-h-11 text-sm" onClick={() => fileRef.current?.click()} data-testid="upload">
              {Icon.upload('size-4')} Upload PDF
            </button>
            <button className="btn btn-secondary min-h-11 text-sm" onClick={async () => triggerDownload(await blankTemplateBlob(form), `${form.id}-blank-sample.pdf`)}>
              {Icon.download('size-4')} Download blank sample
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf,image/*"
              className="sr-only"
              data-testid="upload-input"
              aria-label="Upload a form"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onFile(f)
                e.target.value = ''
              }}
            />
          </div>
          {upload && (
            <div className="mt-3" data-testid="upload-result">
              <Notice tone={upload.tone} role="status">
                {upload.text}
              </Notice>
            </div>
          )}
        </div>

        <section aria-labelledby="privacy" className="mt-6 card p-5">
          <h2 id="privacy" className="flex items-center gap-2 font-sans text-base font-bold">
            <span className="text-jade">{Icon.lock()}</span> Before we start: how your information is handled
          </h2>
          <ul className="mt-3 space-y-2 text-[15px] text-ink-2">
            <li>• Answers are kept <strong>only in this browser</strong> (local storage) so you can resume. Use “Clear session” to delete them.</li>
            <li>• Vaani <strong>never stores audio</strong>. Answers are interpreted on this device.</li>
            <li>
              • If you choose the optional <strong>Smallest.ai</strong> engine below, your recorded answers and Vaani’s replies go through Vaani’s server to
              Smallest.ai, a third-party speech service. This happens only with your separate consent.
            </li>
            <li>
              • Speech recognition is done by your <strong>browser's speech service</strong>. In Google Chrome your voice is sent to Google's servers to be
              transcribed. Safari uses Apple's service.
            </li>
          </ul>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-paper-2/70 p-4">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-[var(--color-jade)]"
              checked={voiceConsent}
              onChange={(e) => setVoiceConsent(e.target.checked)}
              data-testid="voice-consent"
            />
            <span className="text-[15px]">
              <strong>Allow browser voice input.</strong> I understand my speech will be processed by my browser's speech service. If you leave this unticked,
              you can type every answer instead.
            </span>
          </label>
        </section>

        <SpeechSettingsPanel settings={settings} setSettings={setSettings} config={speechConfig} />

        <button className="btn btn-primary mt-6 w-full text-lg sm:w-auto" onClick={onBegin} disabled={!session.formId} data-testid="begin">
          {Icon.mic('size-5')} {tr('begin', lang)}
        </button>
      </div>

      <aside aria-label="Form preview" className="lg:sticky lg:top-24 lg:self-start">
        <p className="eyebrow mb-3">Preview</p>
        <PaperForm form={form} session={session.formId ? session : { ...session, fields: {} as Session['fields'] }} lang={lang} compact />
      </aside>
    </div>
  )
}
