/**
 * Interview dialogue: interprets one user utterance against the current
 * question / pending confirmation and returns the next session state with
 * Vaani's reply appended to the transcript. Pure and deterministic.
 */
import type { FieldDef, FormDef, Lang, Provenance, QuestionDef } from './types'
import type { Awaiting, InputSource, Session } from './session'
import { setFieldValue } from './session'
import { getForm } from './forms'
import { formatMoney, formatValue } from './format'
import { joinList, say } from './messages'
import { errorText } from './validation'
import { extractField, type Extraction } from '../nlu/extract'
import { hasCue, tokenize } from '../nlu/normalize'
import { CORRECTION, NO, REPEAT, REVIEW, SKIP, YES, AGREE } from '../nlu/lexicon'
import { todayIso } from '../nlu/dates'

export type DialogueInput =
  | { kind: 'begin'; now: number }
  | { kind: 'resume'; now: number }
  | { kind: 'utterance'; text: string; source: InputSource; now: number }

export interface Commands {
  yes: boolean
  no: boolean
  repeat: boolean
  skip: boolean
  review: boolean
  correction: boolean
}

export interface Update {
  fieldId: string
  ext: Extraction
}

export interface Interpretation {
  commands: Commands
  updates: Update[]
  mentioned: string[]
}

const COMMAND_WORDS = new Set(
  [...YES, ...NO, ...REPEAT, ...SKIP, ...CORRECTION, ...REVIEW, ...AGREE].flatMap((c) => c.toLowerCase().split(/\s+/)),
)

/** True when an utterance consists only of command words ("yes", "no no", "haan ji"). */
export function isPureCommand(text: string): boolean {
  const toks = tokenize(text)
  return toks.length > 0 && toks.every((t) => COMMAND_WORDS.has(t))
}

export function detectCommands(text: string): Commands {
  const yes = hasCue(text, YES) || hasCue(text, AGREE)
  const no = hasCue(text, NO)
  return {
    yes: yes && !no,
    no,
    repeat: hasCue(text, REPEAT) && tokenize(text).length <= 5,
    skip: hasCue(text, SKIP),
    review: hasCue(text, REVIEW) && tokenize(text).length <= 5,
    correction: hasCue(text, CORRECTION),
  }
}

/** Fields the current turn is about. */
function expectedFields(s: Session, form: FormDef): string[] {
  if (s.awaiting?.kind === 'confirm') return s.awaiting.fieldIds
  if (s.awaiting?.kind === 'clarify') return [s.awaiting.fieldId]
  if (s.stage === 'review') return []
  const q = form.questions.find((x) => x.id === s.questionId)
  return q ? q.fields : []
}

export function interpret(s: Session, form: FormDef, text: string): Interpretation {
  const commands = detectCommands(text)
  const expected = expectedFields(s, form)
  const awaiting = s.awaiting !== null
  const pure = isPureCommand(text)
  const mentioned = form.fields.filter((f) => !f.systemDefault && hasCue(text, f.cues)).map((f) => f.id)
  const correctionTargetsOther = commands.correction && mentioned.some((m) => !expected.includes(m))
  const updates: Update[] = []
  for (const f of form.fields) {
    if (f.systemDefault) continue
    const isExpected = expected.includes(f.id)
    const isMentioned = mentioned.includes(f.id)
    if (!isExpected && !isMentioned) continue
    if (f.type === 'consent' && !isExpected) continue
    if (pure && f.type !== 'consent') continue
    let ctx
    if (awaiting) {
      if (f.type === 'consent') continue
      if (s.awaiting?.kind === 'clarify' && isExpected) {
        ctx = { expected: true, correction: commands.correction || commands.no }
      } else {
        // While waiting for yes/no, only accept values that are offered as a change.
        const changeOffered = commands.no || commands.correction || !commands.yes
        ctx = { expected: false, correction: changeOffered }
      }
    } else if (correctionTargetsOther) {
      ctx = { expected: false, correction: isMentioned }
    } else {
      ctx = { expected: isExpected, correction: commands.correction && isMentioned }
    }
    if (!ctx.expected && !ctx.correction && isExpected && !isMentioned) continue
    const ext = extractField(f, text, ctx)
    if (ext) updates.push({ fieldId: f.id, ext })
  }
  return { commands, updates, mentioned }
}

// ---------- helpers ----------

function label(def: FieldDef, lang: Lang) {
  return def.label[lang].replace(/\s*\((optional|वैकल्पिक|ಐಚ್ಛಿಕ)\)/, '')
}

function vaani(s: Session, text: string, now: number): Session {
  return { ...s, transcript: [...s.transcript, { role: 'vaani', text, lang: s.lang, at: now }] }
}

function questionFor(form: FormDef, fieldId: string): QuestionDef | undefined {
  return form.questions.find((q) => q.fields.includes(fieldId))
}

export function nextQuestion(form: FormDef, s: Session): QuestionDef | null {
  for (const q of form.questions) {
    const open = q.fields.some((id) => {
      const f = s.fields[id]
      const def = form.fields.find((d) => d.id === id)!
      if (def.systemDefault || s.skipped.includes(id)) return false
      return f.status === 'unanswered' || f.status === 'needs_clarification'
    })
    if (open) return q
  }
  return null
}

function askQuestion(s: Session, form: FormDef, q: QuestionDef, now: number, prefix = ''): Session {
  const lang = s.lang
  const filled = q.fields.filter((id) => s.fields[id].value && s.fields[id].status !== 'needs_clarification')
  let text = q.prompt[lang]
  if (filled.length && filled.length < q.fields.length) {
    const missing = q.fields.filter((id) => !filled.includes(id)).map((id) => form.fields.find((f) => f.id === id)!)
    text = `${say('partial', lang, { labels: joinList(missing.map((d) => label(d, lang)), lang) })} ${missing[0].hint[lang]}.`
  }
  return vaani({ ...s, questionId: q.id, awaiting: null, attempts: 0 }, `${prefix}${prefix ? ' ' : ''}${text}`, now)
}

function advance(s: Session, form: FormDef, now: number, prefix = ''): Session {
  const q = nextQuestion(form, s)
  if (!q) {
    if (s.stage === 'review') return vaani({ ...s, awaiting: null, questionId: null }, `${prefix} ${say('reviewUpdated', s.lang)}`.trim(), now)
    return vaani({ ...s, stage: 'review', awaiting: null, questionId: null }, `${prefix} ${say('allDone', s.lang)}`.trim(), now)
  }
  if (s.stage === 'review') return vaani({ ...s, awaiting: null }, `${prefix} ${say('reviewUpdated', s.lang)}`.trim(), now)
  return askQuestion(s, form, q, now, prefix)
}

function items(s: Session, form: FormDef, ids: string[]): string {
  return joinList(
    ids.map((id) => {
      const def = form.fields.find((f) => f.id === id)!
      return `${label(def, s.lang)}: ${formatValue(def, s.fields[id].value, s.lang)}`
    }),
    s.lang,
  )
}

function confirmPrompt(s: Session, form: FormDef, ids: string[], corrected: string | null): string {
  if (corrected && ids.length === 1) {
    const def = form.fields.find((f) => f.id === corrected)!
    const f = s.fields[corrected]
    if (f.previous) {
      return say('corrected', s.lang, {
        label: label(def, s.lang),
        value: formatValue(def, f.value, s.lang),
        previous: formatValue(def, f.previous, s.lang),
      })
    }
  }
  return say('confirm', s.lang, { items: items(s, form, ids) })
}

function clarifyPrompt(s: Session, form: FormDef, a: Extract<Awaiting, { kind: 'clarify' }>): string {
  const def = form.fields.find((f) => f.id === a.fieldId)!
  const lang = s.lang
  const cand = a.candidate ? formatValue(def, a.candidate, lang) : ''
  switch (a.reason) {
    case 'small_amount':
      return say('smallAmount', lang, { heard: a.detail ?? '', candidate: cand })
    case 'monthly_amount':
      return say('monthlyAmount', lang, { heard: formatMoney(a.detail ?? '0'), candidate: cand })
    case 'multiple_amounts':
      return say('multipleAmounts', lang, { heard: joinList((a.detail ?? '').split('|').map(formatMoney), lang), candidate: cand })
    case 'phone_length': {
      const d = a.detail ?? ''
      return say('phoneLength', lang, { count: String(d.length), digits: d.split('').join(' ') })
    }
    case 'missing_year':
      return say('missingYear', lang)
    case 'invalid_date':
      return say('invalidDate', lang, { hint: def.hint[lang] })
    case 'semester':
      return say('semester', lang, { heard: a.detail ?? '', candidate: cand })
    case 'final_year':
      return say('finalYear', lang)
    case 'overwrite_confirmed':
      return say('overwriteConfirmed', lang, { label: label(def, lang), value: formatValue(def, s.fields[a.fieldId].value, lang), candidate: cand })
    case 'low_confidence':
    default:
      return say('lowConfidence', lang, { label: label(def, lang), candidate: cand })
  }
}

/** Clarifications without a usable candidate are re-asked instead of yes/no-confirmed. */
function needsFreshAnswer(a: Extract<Awaiting, { kind: 'clarify' }>): boolean {
  return a.reason === 'phone_length' || a.reason === 'missing_year' || a.reason === 'invalid_date' || a.reason === 'final_year' || !a.candidate
}

function provenanceOf(text: string, source: InputSource, now: number): Provenance {
  return source === 'typed' ? { kind: 'typed', utterance: text, at: now } : { kind: 'speech', utterance: text, at: now }
}

function fillSystemDefaults(s: Session, form: FormDef, now: number): { s: Session; ids: string[] } {
  const ids: string[] = []
  for (const def of form.fields) {
    if (def.systemDefault === 'today' && !s.fields[def.id].value) {
      s = setFieldValue(s, def.id, todayIso(new Date(now)), { kind: 'system', note: "Set to today's date when the applicant agreed to the declaration", at: now })
      ids.push(def.id)
    }
  }
  return { s, ids }
}

/** Provisional fields of the current question that still need a yes. */
function pendingProvisional(s: Session, form: FormDef): string[] {
  const q = form.questions.find((x) => x.id === s.questionId)
  if (!q) return []
  const ids = [...q.fields]
  for (const def of form.fields) if (def.systemDefault && q.fields.some((id) => form.fields.find((d) => d.id === id)?.type === 'consent')) ids.push(def.id)
  return ids.filter((id) => s.fields[id].status === 'provisional')
}

function afterResolution(s: Session, form: FormDef, now: number, prefix: string): Session {
  const pending = pendingProvisional(s, form)
  if (pending.length) return vaani({ ...s, awaiting: { kind: 'confirm', fieldIds: pending } }, `${prefix} ${confirmPrompt(s, form, pending, null)}`.trim(), now)
  return advance(s, form, now, prefix)
}

function applyUpdates(s: Session, form: FormDef, interp: Interpretation, text: string, source: InputSource, now: number): Session {
  const prov = provenanceOf(text, source, now)
  const lang = s.lang
  const awaitingIds = s.awaiting?.kind === 'confirm' ? s.awaiting.fieldIds : s.awaiting?.kind === 'clarify' ? [s.awaiting.fieldId] : []
  const confirmIds: string[] = []
  const notes: string[] = []
  let clarify: Extract<Awaiting, { kind: 'clarify' }> | null = null
  let corrected: string | null = null
  let invalidField: string | null = null

  for (const u of interp.updates) {
    const def = form.fields.find((f) => f.id === u.fieldId)!
    const cur = s.fields[u.fieldId]
    if (u.ext.clarify) {
      if (!clarify) {
        clarify = { kind: 'clarify', fieldId: u.fieldId, reason: u.ext.clarify, candidate: u.ext.value, detail: u.ext.detail }
        s = { ...s, fields: { ...s.fields, [u.fieldId]: { ...cur, status: cur.status === 'confirmed' ? 'confirmed' : 'needs_clarification', candidate: u.ext.value || null } } }
      }
      continue
    }
    if (cur.value === u.ext.value) {
      if (cur.status === 'confirmed') notes.push(say('alreadyNoted', lang, { label: label(def, lang), value: formatValue(def, cur.value, lang) }))
      else confirmIds.push(u.fieldId)
      continue
    }
    if (cur.status === 'confirmed' && !interp.commands.correction && !awaitingIds.includes(u.fieldId)) {
      if (!clarify) clarify = { kind: 'clarify', fieldId: u.fieldId, reason: 'overwrite_confirmed', candidate: u.ext.value }
      continue
    }
    const hadValue = cur.value !== null && cur.value !== ''
    s = setFieldValue(s, u.fieldId, u.ext.value, prov)
    const after = s.fields[u.fieldId]
    if (after.errors.length) {
      notes.push(say('invalidValue', lang, { error: errorText(after.errors[0], lang), label: label(def, lang) }))
      invalidField ??= u.fieldId
      continue
    }
    if (hadValue) corrected = u.fieldId
    confirmIds.push(u.fieldId)
    if (def.type === 'consent') {
      const r = fillSystemDefaults(s, form, now)
      s = r.s
      confirmIds.push(...r.ids)
    }
  }

  const prefix = notes.join(' ')
  if (clarify) {
    return vaani({ ...s, awaiting: clarify }, `${prefix} ${clarifyPrompt(s, form, clarify)}`.trim(), now)
  }
  if (confirmIds.length) {
    // Also re-confirm other provisional answers to the same question.
    const ids = [...new Set([...confirmIds, ...(s.stage === 'interview' ? pendingProvisional(s, form) : [])])]
    return vaani({ ...s, awaiting: { kind: 'confirm', fieldIds: ids } }, `${prefix} ${confirmPrompt(s, form, ids, corrected)}`.trim(), now)
  }
  if (invalidField) {
    const q = questionFor(form, invalidField)
    return vaani({ ...s, awaiting: null, questionId: s.stage === 'interview' ? q?.id ?? s.questionId : s.questionId }, prefix, now)
  }
  return vaani(s, prefix || say('yesOrChange', lang), now)
}

export function handleUtterance(s: Session, input: DialogueInput): Session {
  const form = getForm(s.formId!)
  const lang = s.lang
  if (input.kind === 'begin') {
    const q = nextQuestion(form, s)
    const intro = say('intro', lang, { form: form.title[lang] })
    if (!q) return advance(vaani(s, intro, input.now), form, input.now)
    return askQuestion(vaani(s, intro, input.now), form, q, input.now)
  }
  if (input.kind === 'resume') return advance({ ...s, awaiting: null }, form, input.now)

  const { text, source, now } = input
  if (!text.trim()) return s
  s = { ...s, transcript: [...s.transcript, { role: 'user', text: text.trim(), lang, at: now, source }] }
  const interp = interpret(s, form, text)
  const c = interp.commands
  const lastVaani = [...s.transcript].reverse().find((t) => t.role === 'vaani')?.text ?? ''

  if (s.awaiting?.kind === 'clarify') {
    const a = s.awaiting
    if (interp.updates.length && !(c.yes && !c.no && interp.updates.every((u) => u.fieldId === a.fieldId && u.ext.value === a.candidate))) {
      return applyUpdates(s, form, interp, text, source, now)
    }
    const def = form.fields.find((f) => f.id === a.fieldId)!
    if (c.yes && !needsFreshAnswer(a)) {
      s = setFieldValue(s, a.fieldId, a.candidate, provenanceOf(text, source, now))
      const f = s.fields[a.fieldId]
      if (f.errors.length) {
        return vaani({ ...s, awaiting: null }, say('invalidValue', lang, { error: errorText(f.errors[0], lang), label: label(def, lang) }), now)
      }
      s = { ...s, fields: { ...s.fields, [a.fieldId]: { ...f, status: 'confirmed' } } }
      return afterResolution({ ...s, awaiting: null }, form, now, say('confirmedNext', lang))
    }
    if (c.no || (c.yes && needsFreshAnswer(a))) {
      const cur = s.fields[a.fieldId]
      const keep = a.reason === 'overwrite_confirmed'
      s = { ...s, awaiting: null, fields: { ...s.fields, [a.fieldId]: { ...cur, candidate: null, status: keep ? cur.status : cur.value ? 'needs_clarification' : 'unanswered' } } }
      if (keep) return afterResolution(s, form, now, say('confirmedNext', lang))
      const q = questionFor(form, a.fieldId)
      return vaani({ ...s, questionId: s.stage === 'interview' ? q?.id ?? s.questionId : s.questionId }, say('rejected', lang, { labels: `${label(def, lang)}, ${def.hint[lang]}` }), now)
    }
    if (c.repeat) return vaani(s, lastVaani, now)
    return vaani(s, `${say('yesOrChange', lang)}`, now)
  }

  if (s.awaiting?.kind === 'confirm') {
    const a = s.awaiting
    if (interp.updates.length) return applyUpdates(s, form, interp, text, source, now)
    if (c.yes) {
      const fields = { ...s.fields }
      for (const id of a.fieldIds) if (fields[id].value && !fields[id].errors.length) fields[id] = { ...fields[id], status: 'confirmed' }
      return afterResolution({ ...s, fields, awaiting: null }, form, now, say('confirmedNext', lang))
    }
    if (c.no) {
      const labels = joinList(a.fieldIds.map((id) => label(form.fields.find((f) => f.id === id)!, lang)), lang)
      return vaani({ ...s, awaiting: null }, say('rejected', lang, { labels }), now)
    }
    if (c.repeat) return vaani(s, lastVaani, now)
    if (c.correction) return vaani(s, say('whatToChange', lang), now)
    return vaani(s, say('yesOrChange', lang), now)
  }

  // No pending confirmation: this is an answer to the current question (or a command).
  const q = form.questions.find((x) => x.id === s.questionId)
  if (!interp.updates.length) {
    if (c.repeat) return vaani(s, q && s.stage === 'interview' ? q.prompt[lang] : lastVaani, now)
    if (c.review && s.stage === 'interview') return vaani({ ...s, stage: 'review', awaiting: null }, say('goingToReview', lang), now)
    if (q && s.stage === 'interview') {
      const defs = q.fields.map((id) => form.fields.find((f) => f.id === id)!)
      if (defs.some((d) => d.type === 'consent') && c.no) return vaani(s, say('declined', lang), now)
      if (c.skip) {
        if (defs.every((d) => !d.required)) return advance({ ...s, skipped: [...new Set([...s.skipped, ...q.fields])] }, form, now, say('skipped', lang))
        return vaani(s, `${say('requiredNoSkip', lang, { label: label(defs[0], lang) })} ${q.prompt[lang]}`, now)
      }
    }
    if (c.correction || s.stage === 'review') return vaani(s, say('whatToChange', lang), now)
    const attempts = s.attempts + 1
    const defs = (q?.fields ?? []).map((id) => form.fields.find((f) => f.id === id)!).filter((d) => !s.fields[d.id].value || s.fields[d.id].status === 'needs_clarification')
    const target = defs.length ? defs : (q?.fields ?? []).map((id) => form.fields.find((f) => f.id === id)!)
    let reply = say('notUnderstood', lang, { labels: joinList(target.map((d) => label(d, lang)), lang), hint: target[0]?.hint[lang] ?? '' })
    if (attempts >= 2) reply += ` ${say('suggestTyping', lang)}`
    return vaani({ ...s, attempts }, reply, now)
  }
  return applyUpdates(s, form, interp, text, source, now)
}
