/**
 * The application session and its deterministic state machine.
 *
 *   start → language → document → interview → review → confirmation → export
 *
 * `reduce(session, event)` is pure: no I/O, no timers, no randomness. All
 * side effects (speech, storage, PDF) are driven by the UI from the result.
 */
import type { FieldDef, FieldState, FormDef, Lang, Provenance } from './types'
import { extractField } from '../nlu/extract'
import { FORMS, getForm } from './forms'
import { validateValue } from './validation'
import { handleUtterance } from './dialogue'
import type { ClarifyReason } from '../nlu/extract'

export type Stage = 'start' | 'language' | 'document' | 'interview' | 'review' | 'confirmation' | 'export'

export const STAGES: Stage[] = ['start', 'language', 'document', 'interview', 'review', 'confirmation', 'export']

export type Awaiting =
  | null
  | { kind: 'confirm'; fieldIds: string[] }
  | { kind: 'clarify'; fieldId: string; reason: ClarifyReason | 'overwrite_confirmed'; candidate: string; detail?: string }

export interface Turn {
  role: 'vaani' | 'user'
  text: string
  lang: Lang
  at: number
  source?: 'speech' | 'typed' | 'simulated'
}

export interface Session {
  version: 1
  stage: Stage
  lang: Lang
  formId: string | null
  fields: Record<string, FieldState>
  questionId: string | null
  awaiting: Awaiting
  attempts: number
  skipped: string[]
  transcript: Turn[]
  finalConsent: boolean
  exportedAt: number | null
}

export type InputSource = 'speech' | 'typed' | 'simulated'

export type Event =
  | { type: 'START' }
  | { type: 'CHOOSE_LANGUAGE'; lang: Lang }
  | { type: 'CHOOSE_FORM'; formId: string }
  | { type: 'BEGIN_INTERVIEW'; now: number }
  | { type: 'UTTERANCE'; text: string; source: InputSource; now: number }
  | { type: 'GO_REVIEW'; now: number }
  | { type: 'RESUME_INTERVIEW'; now: number }
  | { type: 'EDIT_FIELD'; fieldId: string; value: string; now: number }
  | { type: 'CONFIRM_FIELD'; fieldId: string }
  | { type: 'CONFIRM_ALL_NONCRITICAL' }
  | { type: 'PROCEED_TO_CONFIRMATION' }
  | { type: 'SET_FINAL_CONSENT'; value: boolean }
  | { type: 'EXPORTED'; now: number }
  | { type: 'BACK'; now: number }
  | { type: 'RESET' }

export function newSession(): Session {
  return {
    version: 1,
    stage: 'start',
    lang: 'en',
    formId: null,
    fields: {},
    questionId: null,
    awaiting: null,
    attempts: 0,
    skipped: [],
    transcript: [],
    finalConsent: false,
    exportedAt: null,
  }
}

export function initFields(form: FormDef): Record<string, FieldState> {
  const out: Record<string, FieldState> = {}
  for (const f of form.fields) out[f.id] = { id: f.id, value: null, status: 'unanswered', provenance: null, errors: [] }
  return out
}

/** Explicit table of allowed stage transitions. */
export const TRANSITIONS: Record<Stage, Stage[]> = {
  start: ['language'],
  language: ['start', 'document'],
  document: ['language', 'interview'],
  interview: ['document', 'review'],
  review: ['interview', 'confirmation'],
  confirmation: ['review', 'export'],
  export: ['start'],
}

export function canTransition(from: Stage, to: Stage): boolean {
  return TRANSITIONS[from].includes(to)
}

function moveTo(s: Session, to: Stage): Session {
  if (!canTransition(s.stage, to)) throw new Error(`Illegal transition ${s.stage} → ${to}`)
  return { ...s, stage: to }
}

export interface ReadinessReport {
  missingRequired: string[]
  unconfirmedCritical: string[]
  unconfirmed: string[]
  invalid: string[]
  ready: boolean
}

export function readiness(s: Session): ReadinessReport {
  const form = s.formId ? getForm(s.formId) : null
  const r: ReadinessReport = { missingRequired: [], unconfirmedCritical: [], unconfirmed: [], invalid: [], ready: false }
  if (!form) return r
  for (const f of form.fields) {
    const st = s.fields[f.id]
    const empty = !st || st.value === null || st.value === ''
    if (f.required && empty) r.missingRequired.push(f.id)
    if (!empty && st.status !== 'confirmed') {
      r.unconfirmed.push(f.id)
      if (f.critical) r.unconfirmedCritical.push(f.id)
    }
    if (st?.status === 'needs_clarification') r.invalid.push(f.id)
    if (!empty && validateValue(f, st.value).length) r.invalid.push(f.id)
  }
  r.invalid = [...new Set(r.invalid)]
  r.ready = !r.missingRequired.length && !r.unconfirmed.length && !r.invalid.length
  return r
}

export function progress(s: Session): { done: number; total: number } {
  const form = s.formId ? getForm(s.formId) : null
  if (!form) return { done: 0, total: 0 }
  const counted = form.fields.filter((f) => f.required || s.fields[f.id]?.value)
  const done = counted.filter((f) => s.fields[f.id]?.status === 'confirmed').length
  return { done, total: counted.length }
}

export function setFieldValue(s: Session, fieldId: string, value: string, provenance: Provenance): Session {
  const form = getForm(s.formId!)
  const def = form.fields.find((f) => f.id === fieldId)!
  const prev = s.fields[fieldId]
  const errors = validateValue(def, value)
  const next: FieldState = {
    ...prev,
    value,
    status: errors.length ? 'needs_clarification' : 'provisional',
    provenance,
    errors,
    candidate: null,
    previous: prev.value && prev.value !== value ? prev.value : prev.previous ?? null,
  }
  return { ...s, fields: { ...s.fields, [fieldId]: next } }
}

/** Typed edits go through the same extractors ("14 Aug 2006" → 2006-08-14, "80k" → 80000). */
export function normalizeManual(def: FieldDef, raw: string): string {
  if (def.type === 'name' || def.type === 'text') return raw
  const ext = extractField(def, raw, { expected: true, correction: false })
  return ext && ext.value && !ext.clarify ? ext.value : raw
}

export function reduce(s: Session, e: Event): Session {
  switch (e.type) {
    case 'START':
      return moveTo({ ...newSession(), lang: s.lang }, 'language')
    case 'CHOOSE_LANGUAGE':
      if (s.stage !== 'language' && s.stage !== 'document') return s
      if (s.stage !== 'language') return { ...s, lang: e.lang }
      // Arrive at the document step with the primary form already selected (no empty frame).
      const withForm = s.formId ? s : { ...s, formId: FORMS[0].id, fields: initFields(FORMS[0]) }
      return moveTo({ ...withForm, lang: e.lang }, 'document')
    case 'CHOOSE_FORM': {
      if (s.stage !== 'document') return s
      const form = getForm(e.formId)
      if (s.formId === e.formId) return s
      return { ...s, formId: form.id, fields: initFields(form), questionId: null, awaiting: null, skipped: [], transcript: [], attempts: 0 }
    }
    case 'BEGIN_INTERVIEW': {
      if (s.stage !== 'document' || !s.formId) return s
      const next = moveTo(s, 'interview')
      return handleUtterance(next, { kind: s.transcript.length ? 'resume' : 'begin', now: e.now })
    }
    case 'UTTERANCE': {
      if (s.stage !== 'interview' && s.stage !== 'review') return s
      return handleUtterance(s, { kind: 'utterance', text: e.text, source: e.source, now: e.now })
    }
    case 'GO_REVIEW':
      if (s.stage !== 'interview') return s
      return { ...moveTo(s, 'review'), awaiting: null }
    case 'RESUME_INTERVIEW': {
      if (s.stage !== 'review') return s
      return handleUtterance(moveTo(s, 'interview'), { kind: 'resume', now: e.now })
    }
    case 'EDIT_FIELD': {
      if (!s.formId || !['interview', 'review'].includes(s.stage)) return s
      const v = e.value.trim()
      if (!v) {
        const f = s.fields[e.fieldId]
        return { ...s, fields: { ...s.fields, [e.fieldId]: { ...f, value: null, status: 'unanswered', provenance: null, errors: [], previous: f.value } } }
      }
      return setFieldValue(s, e.fieldId, normalizeManual(getForm(s.formId).fields.find((f) => f.id === e.fieldId)!, v), { kind: 'manual_edit', at: e.now })
    }
    case 'CONFIRM_FIELD': {
      const f = s.fields[e.fieldId]
      if (!f || f.value === null || f.value === '' || f.errors.length || f.status === 'needs_clarification') return s
      return { ...s, fields: { ...s.fields, [e.fieldId]: { ...f, status: 'confirmed' } } }
    }
    case 'CONFIRM_ALL_NONCRITICAL': {
      const form = getForm(s.formId!)
      const fields = { ...s.fields }
      for (const def of form.fields) {
        const f = fields[def.id]
        if (!def.critical && f.value && f.status === 'provisional' && !f.errors.length) fields[def.id] = { ...f, status: 'confirmed' }
      }
      return { ...s, fields }
    }
    case 'PROCEED_TO_CONFIRMATION':
      if (s.stage !== 'review' || !readiness(s).ready) return s
      return { ...moveTo(s, 'confirmation'), finalConsent: false }
    case 'SET_FINAL_CONSENT':
      if (s.stage !== 'confirmation') return s
      return { ...s, finalConsent: e.value }
    case 'EXPORTED':
      if (s.stage !== 'confirmation' || !s.finalConsent || !readiness(s).ready) return s
      return { ...moveTo(s, 'export'), exportedAt: e.now }
    case 'BACK': {
      const back: Partial<Record<Stage, Stage>> = { language: 'start', document: 'language', interview: 'document', review: 'interview', confirmation: 'review' }
      const to = back[s.stage]
      if (!to) return s
      if (s.stage === 'review') return handleUtterance(moveTo(s, 'interview'), { kind: 'resume', now: e.now })
      return { ...moveTo(s, to), awaiting: to === 'document' ? null : s.awaiting }
    }
    case 'RESET':
      return newSession()
  }
}
