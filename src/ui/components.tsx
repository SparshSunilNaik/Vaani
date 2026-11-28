import type { ReactNode } from 'react'
import type { FieldDef, FieldState, FormDef, Lang } from '../domain/types'
import type { Session } from '../domain/session'
import { formatValue } from '../domain/format'
import { tr, trList } from './strings'
import type { MicState } from './useVoice'

// ---------- icons (inline, no icon font) ----------
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
export const Icon = {
  mic: (c = 'size-6') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  ),
  stop: (c = 'size-6') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden>
      <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" />
    </svg>
  ),
  check: (c = 'size-4') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P} strokeWidth={2.6}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ),
  dot: (c = 'size-2') => (
    <svg viewBox="0 0 8 8" className={c} aria-hidden>
      <circle cx="4" cy="4" r="4" fill="currentColor" />
    </svg>
  ),
  alert: (c = 'size-4') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M12 8v5M12 16.5v.5" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  ),
  speaker: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M4 10v4h4l5 4V6L8 10H4Z" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  ),
  arrow: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  ),
  back: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  ),
  doc: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h6" />
    </svg>
  ),
  lock: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  ),
  download: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  ),
  upload: (c = 'size-5') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M12 20V9M7 14l5-5 5 5M5 4h14" />
    </svg>
  ),
  pencil: (c = 'size-4') => (
    <svg viewBox="0 0 24 24" className={c} aria-hidden {...P}>
      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
    </svg>
  ),
}

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      <span className={`font-display font-semibold tracking-tight text-jade ${small ? 'text-2xl' : 'text-3xl'}`}>Vaani</span>
      <span className="text-sm text-ink-3" lang="hi">
        वाणी
      </span>
      <span className="text-sm text-ink-3" lang="kn">
        ವಾಣಿ
      </span>
    </span>
  )
}

// ---------- status ----------
export type DisplayStatus = FieldState['status'] | 'skipped'

export function displayStatus(s: Session, id: string): DisplayStatus {
  const f = s.fields[id]
  if (s.skipped.includes(id) && !f.value) return 'skipped'
  return f.status
}

export function StatusChip({ status, lang }: { status: DisplayStatus; lang: Lang }) {
  const map: Record<DisplayStatus, string> = {
    unanswered: 'bg-paper-2 text-ink-3',
    provisional: 'bg-marigold-50 text-marigold',
    confirmed: 'bg-jade-50 text-jade',
    needs_clarification: 'bg-vermilion-50 text-vermilion',
    skipped: 'bg-paper-2 text-ink-3',
  }
  const icon =
    status === 'confirmed' ? Icon.check('size-3.5') : status === 'needs_clarification' ? Icon.alert('size-3.5') : Icon.dot('size-1.5')
  return (
    <span className={`chip ${map[status]}`} data-status={status}>
      {icon}
      {tr(status, lang)}
    </span>
  )
}

// ---------- stepper ----------
const STEP_STAGES = ['language', 'document', 'interview', 'review', 'confirmation', 'export'] as const

export function Stepper({ stage, lang }: { stage: Session['stage']; lang: Lang }) {
  const idx = STEP_STAGES.indexOf(stage as (typeof STEP_STAGES)[number])
  const labels = trList('steps', lang)
  return (
    <nav aria-label="Progress" className="w-full">
      <ol className="flex items-center gap-1.5">
        {labels.map((l, i) => {
          const state = i < idx ? 'done' : i === idx ? 'current' : 'todo'
          return (
            <li key={l} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={state === 'current' ? 'step' : undefined}>
              <span
                className={`h-1 rounded-full transition-colors ${state === 'done' ? 'bg-jade' : state === 'current' ? 'bg-jade-500' : 'bg-line'}`}
              />
              <span className={`hidden truncate text-xs sm:block ${state === 'current' ? 'font-semibold text-ink' : 'text-ink-3'}`}>{l}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-1 text-xs font-semibold text-ink-2 sm:hidden">
        {idx + 1}/{labels.length} · {labels[idx]}
      </p>
    </nav>
  )
}

// ---------- microphone ----------
export function MicButton({
  state,
  lang,
  disabled,
  onPress,
  size = 'lg',
}: {
  state: MicState
  lang: Lang
  disabled?: boolean
  onPress: () => void
  size?: 'lg' | 'md'
}) {
  const label = state === 'listening' ? tr('listening', lang) : state === 'processing' ? tr('processing', lang) : state === 'speaking' ? tr('speaking', lang) : tr('tapToSpeak', lang)
  const dim = size === 'lg' ? 'size-28 sm:size-32' : 'size-20'
  const tone =
    state === 'listening'
      ? 'bg-jade text-white'
      : state === 'speaking'
        ? 'bg-marigold-50 text-marigold border-2 border-marigold-400'
        : state === 'processing'
          ? 'bg-jade-700 text-white'
          : 'bg-jade text-white hover:bg-jade-700'
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative grid place-items-center">
        {state === 'speaking' && <span className={`absolute ${dim} animate-breathe rounded-full bg-marigold-400/25 [scale:1.12]`} aria-hidden />}
        {state === 'listening' && (
          <>
            <span className={`absolute ${dim} animate-ring rounded-full bg-jade-500`} aria-hidden />
            <span className={`absolute ${dim} animate-ring rounded-full bg-jade-500 [animation-delay:0.8s]`} aria-hidden />
          </>
        )}
        <button
          type="button"
          onClick={onPress}
          disabled={disabled || state === 'processing'}
          aria-label={label}
          aria-pressed={state === 'listening'}
          data-mic-state={state}
          data-testid="mic"
          className={`relative grid ${dim} place-items-center rounded-full shadow-lift transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${tone}`}
        >
          {state === 'listening' ? (
            <Bars />
          ) : state === 'processing' ? (
            <span className="size-9 animate-spin rounded-full border-[3px] border-white/30 border-t-white" aria-hidden />
          ) : state === 'speaking' ? (
            Icon.speaker(size === 'lg' ? 'size-10' : 'size-8')
          ) : (
            Icon.mic(size === 'lg' ? 'size-11' : 'size-8')
          )}
        </button>
      </div>
      <p className="min-h-6 text-center text-sm font-semibold text-ink-2" aria-live="polite">
        {label}
      </p>
    </div>
  )
}

function Bars() {
  return (
    <span className="flex h-10 items-center gap-1.5" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className="w-1.5 rounded-full bg-white motion-safe:animate-[bar_0.9s_ease-in-out_infinite]"
          style={{ height: `${[40, 75, 100, 70, 45][i]}%`, animationDelay: `${i * 0.12}s` }}
        />
      ))}
      <style>{'@keyframes bar{0%,100%{transform:scaleY(.45)}50%{transform:scaleY(1)}}'}</style>
    </span>
  )
}

// ---------- paper form preview ----------
export function PaperForm({
  form,
  session,
  lang,
  activeFields = [],
  compact = false,
}: {
  form: FormDef
  session: Session
  lang: Lang
  activeFields?: string[]
  compact?: boolean
}) {
  return (
    <div className="card relative overflow-hidden" data-testid="paper-form">
      <div className="border-b border-line bg-paper-2/60 px-5 py-4">
        <p className="eyebrow text-marigold">{form.subtitle[lang]}</p>
        <h3 className="mt-1 text-lg leading-snug font-semibold">{form.title[lang]}</h3>
      </div>
      <ul className={`divide-y divide-line/70 ${compact ? 'text-sm' : ''}`}>
        {form.fields.map((def) => (
          <PaperRow key={def.id} def={def} session={session} lang={lang} active={activeFields.includes(def.id)} />
        ))}
      </ul>
    </div>
  )
}

function PaperRow({ def, session, lang, active }: { def: FieldDef; session: Session; lang: Lang; active: boolean }) {
  const f = session.fields[def.id]
  const st = displayStatus(session, def.id)
  const value = f?.value ? formatValue(def, f.value, lang) : null
  return (
    <li
      className={`flex items-start justify-between gap-3 px-5 py-3 transition-colors ${active ? 'bg-jade-50/70' : ''}`}
      data-field={def.id}
      data-status={st}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-3">
          {def.label[lang]}
          {def.critical && <span className="ml-1 text-marigold" title={tr('mustConfirm', lang)}>*</span>}
        </p>
        <p className={`mt-0.5 break-words ${value ? 'font-medium text-ink' : 'text-ink-3/70'}`}>{value ?? '—'}</p>
      </div>
      <div className="shrink-0 pt-0.5">
        <StatusChip status={st} lang={lang} />
      </div>
    </li>
  )
}

export function Notice({ tone = 'info', children, role }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode; role?: string }) {
  const t = {
    info: 'bg-paper-2 text-ink-2 border-line',
    warn: 'bg-marigold-50 text-[#6d4505] border-marigold-400/40',
    error: 'bg-vermilion-50 text-vermilion border-vermilion/30',
    ok: 'bg-jade-50 text-jade-700 border-jade-100',
  }[tone]
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${t}`}>
      <span className="mt-0.5 shrink-0">{tone === 'ok' ? Icon.check() : Icon.alert()}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
