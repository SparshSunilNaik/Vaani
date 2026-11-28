/**
 * Typed value extractors. Each returns a canonical stored value plus, when
 * the input is ambiguous, a clarification request instead of a guess.
 */
import type { FieldDef } from '../domain/types'
import { parseDate } from './dates'
import { COURSES, DISTRICTS, OCCUPATIONS, RELATIONS, SUBJECTS, AGREE, YES, NO, MONTHLY, type Concept } from './lexicon'
import { canonical, findCue, hasCue, searchable, titleCase, tokenize, hasIndicScript } from './normalize'
import { parseAmounts, parseDigitString, numberTokens } from './numbers'

export type ClarifyReason =
  | 'small_amount'
  | 'monthly_amount'
  | 'multiple_amounts'
  | 'phone_length'
  | 'missing_year'
  | 'invalid_date'
  | 'semester'
  | 'final_year'
  | 'low_confidence'

export interface Extraction {
  value: string
  /** When present, the value is a candidate that needs a yes/no from the user. */
  clarify?: ClarifyReason
  /** Extra data for prompts (e.g. raw heard amount). */
  detail?: string
}

export interface ExtractContext {
  /** True when the current question is asking for this field. */
  expected: boolean
  /** True when the utterance is an explicit correction. */
  correction: boolean
}

function findConcept(text: string, concepts: Concept[]): { concept: Concept; form: string; pos: number } | null {
  const hay = searchable(text)
  let best: { concept: Concept; form: string; pos: number } | null = null
  for (const concept of concepts) {
    for (const form of concept.forms) {
      const f = form.toLowerCase()
      const indic = hasIndicScript(f)
      const pos = indic ? hay.indexOf(f) : hay.indexOf(` ${f} `)
      if (pos === -1) continue
      // Prefer longer (more specific) matches, then earlier ones.
      if (!best || f.length > best.form.length || (f.length === best.form.length && pos < best.pos)) best = { concept, form: f, pos }
    }
  }
  return best
}

// ---------- free text ----------

const LEAD_PATTERNS: RegExp[] = [
  /^(okay|ok|so|well|um+|uh+|yes|haan|ji|ಹಾಂ|ಸರಿ|no|nope|nahi|nahin|नहीं|ಇಲ್ಲ|actually|sorry|wait)\s+/,
  /^(it should be|it's|it is|its|that is|that's)\s+/,
  /^(my )?(full )?name(\s+is)?(\s+|$)/, /^(i am|i'm|im|this is|it is|it's|its|myself|call me)(\s+|$)/,
  /^(mera|meri)\s+(pura\s+|poora\s+)?naam(\s+|$)/, /^(मेरा|मेरी)\s+(पूरा\s+)?नाम(\s+|$)/, /^ನನ್ನ\s+(ಪೂರ್ಣ\s+)?ಹೆಸರು(\s+|$)/,
  /^(i study|i am studying|i'm studying|i study at|studying|i go to|i am in|i'm in|i am at|my college is|my college name is|college name is|the college is|my institution is)\s+(at|in)?\s*/,
  /^(main|mai|मैं)\s+/, /^ನಾನು\s+/,
  /^(i live in|i am from|i'm from|i stay in|we live in|my district is|district is|i'm living in|i am living in)\s+/,
  /^(it's|it is|my course is|course is|i am doing|i'm doing|i do|doing)\s+/,
]
const TRAIL_PATTERNS: RegExp[] = [
  /\s+(hai|hain|hoon|hu|hun|है|हैं|हूं|हूँ|ಆಗಿದೆ|ಅಂತ|ಎಂದು|ಇದೆ|ಆಗಿರುತ್ತದೆ)$/,
  /\s+(mein|me|में)\s+(padhta|padhti|parhta|parhti|पढ़ता|पढ़ती|पढता|पढती|rehta|rehti|रहता|रहती)(\s+(hoon|hu|हूं|हूँ))?$/,
  /\s*(ನಲ್ಲಿ|ಯಲ್ಲಿ)?\s+(ಓದುತ್ತಿದ್ದೇನೆ|ಓದುತ್ತೇನೆ|ವಾಸಿಸುತ್ತೇನೆ|ಇದ್ದೇನೆ)$/,
  /\s+(district|jilla|zila|जिला|ಜಿಲ್ಲೆ|ಜಿಲ್ಲೆಯಲ್ಲಿ)$/,
  /\s+(please|thank you|thanks)$/,
]

export function stripFillers(raw: string): string {
  // Recognisers sometimes insert "?", "!" or ";" mid-utterance ("ನನ್ನ ಹೆಸರು? ಅನನ್ಯ ರಾವ್").
  let s = canonical(raw).replace(/[.,!?।]+$/g, '').replace(/[“”"]/g, '').replace(/\s*[?!;:।]+\s*/g, ' ').trim()
  for (let round = 0; round < 3; round++) {
    const before = s
    for (const p of LEAD_PATTERNS) s = s.replace(p, '')
    for (const p of TRAIL_PATTERNS) s = s.replace(p, '')
    s = s.trim()
    if (s === before) break
  }
  return s
}

const COMMANDISH = new Set(
  [...YES, ...NO, ...AGREE, 'repeat', 'again', 'skip', 'change', 'actually', 'correct', 'wrong', 'please', 'it', 'that', 'is', 'the', 'my', 'to']
    .flatMap((c) => c.toLowerCase().split(/\s+/)),
)
function isCommandOnly(s: string): boolean {
  const t = tokenize(s)
  return t.every((w) => COMMANDISH.has(w))
}

/** For a correction like "change my college to X" take what follows " to ". */
function correctionTail(raw: string): string {
  const c = canonical(raw)
  const m = c.match(/\b(?:to|as|is|should be|will be)\s+(.+)$/)
  return m ? m[1] : raw
}

/** Restore the original casing of words from the raw utterance (keeps "KLE", "B.V.B"). */
function restoreCase(value: string, raw: string): string {
  const words = raw.normalize('NFC').split(/\s+/)
  return value
    .split(' ')
    .map((w) => {
      const orig = words.find((o) => o.replace(/[.,!?]+$/, '').toLowerCase() === w)
      if (orig && /[A-Z]/.test(orig)) return orig.replace(/[.,!?।]+$/, '')
      return titleCase(w)
    })
    .join(' ')
}

function extractFreeText(field: FieldDef, raw: string, ctx: ExtractContext): Extraction | null {
  if (!ctx.expected && !ctx.correction) return null
  const src = ctx.correction ? correctionTail(raw) : raw
  let s = stripFillers(src)
  if (field.type === 'name') s = s.replace(/[0-9]/g, '').trim()
  if (!s || isCommandOnly(s)) return null
  const words = s.split(/\s+/)
  const max = field.type === 'name' ? 6 : 14
  if (words.length > max) return { value: restoreCase(s, raw), clarify: 'low_confidence' }
  return { value: restoreCase(s, raw) }
}

// ---------- typed extractors ----------

function extractDate(raw: string, ctx: ExtractContext): Extraction | null {
  const r = parseDate(raw)
  if (!r) return null
  if (r.iso) return { value: r.iso }
  if (!ctx.expected && !ctx.correction) return null
  if (r.problem === 'missing_year') return { value: '', clarify: 'missing_year', detail: `${r.partial?.day}-${r.partial?.month}` }
  return { value: '', clarify: 'invalid_date' }
}

function extractMoney(raw: string, ctx: ExtractContext): Extraction | null {
  const spans = parseAmounts(raw)
  const significant = spans.filter((s) => s.hasMultiplier || (!s.hasWords && s.value >= 100))
  const monthly = hasCue(raw, MONTHLY)
  const pick = (v: number): Extraction => {
    const value = String(Math.round(v))
    if (monthly) return { value: String(Math.round(v * 12)), clarify: 'monthly_amount', detail: value }
    return { value }
  }
  if (significant.length > 0) {
    const distinct = [...new Set(significant.map((s) => s.value))]
    if (distinct.length > 1 && !ctx.correction) {
      return { value: String(Math.round(distinct[distinct.length - 1])), clarify: 'multiple_amounts', detail: distinct.map(String).join('|') }
    }
    return pick(significant[significant.length - 1].value)
  }
  if (!ctx.expected && !ctx.correction) return null
  const small = spans.filter((s) => s.value >= 10 && s.value < 1000)
  if (small.length) {
    const heard = small[small.length - 1].value
    return { value: String(Math.round(heard * 1000 * (monthly ? 12 : 1))), clarify: 'small_amount', detail: String(heard) }
  }
  return null
}

function extractPhone(raw: string, ctx: ExtractContext): Extraction | null {
  if (!ctx.expected && !ctx.correction) return null
  let digits = parseDigitString(canonical(raw).replace(/\+/g, ' '))
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  if (digits.length < 4) return null
  if (/^[6-9]\d{9}$/.test(digits)) return { value: digits }
  return { value: '', clarify: 'phone_length', detail: digits }
}

function extractEmail(raw: string, ctx: ExtractContext): Extraction | null {
  let s = ` ${canonical(raw)} `
  s = s
    .replace(/\s(at the rate of|at the rate|at sign|at|एट|ಅಟ್)\s/g, ' @ ')
    .replace(/\s(dot|डॉट|ಡಾಟ್|point)\s/g, ' . ')
    .replace(/\s(underscore|अंडरस्कोर)\s/g, ' _ ')
    .replace(/\s(dash|hyphen)\s/g, ' - ')
  // collapse around symbols, then collapse spelled-out single letters ("p r i y a")
  s = s.replace(/\s*([._-])\s*/g, '$1').replace(/\s*@\s*/g, ' @ ')
  const at = s.indexOf(' @ ')
  if (at !== -1) {
    // Local part: the words just before "@", stopping at framing words ("my email is").
    const STOP = new Set(['is', 'my', 'email', 'mail', 'id', 'address', 'its', "it's", 'hai', 'है', 'ಇದೆ', 'ಇಮೇಲ್', 'ईमेल', 'मेरा', 'meri', 'mera', 'ನನ್ನ', 'e'])
    const left = s.slice(0, at).trim().split(/\s+/)
    const local: string[] = []
    for (let i = left.length - 1; i >= 0 && !STOP.has(left[i]); i--) local.unshift(left[i])
    const right = s.slice(at + 3).trim().split(/\s+/)[0] ?? ''
    s = `${local.join('')}@${right}`
  }
  const m = s.match(/[a-z0-9][a-z0-9._-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/)
  if (m) return { value: m[0] }
  if (ctx.expected && s.includes('@')) return { value: '', clarify: 'low_confidence' }
  return null
}

function extractOccupation(raw: string, ctx: ExtractContext): Extraction | null {
  const occ = findConcept(raw, OCCUPATIONS)
  if (!occ) return null
  const rel = findConcept(raw, RELATIONS)
  const value = rel ? `${occ.concept.value} (${rel.concept.value})` : occ.concept.value
  void ctx
  return { value }
}

function extractDistrict(raw: string, ctx: ExtractContext): Extraction | null {
  const d = findConcept(raw, DISTRICTS)
  if (d) return { value: d.concept.value }
  if (!ctx.expected && !ctx.correction) return null
  const s = stripFillers(ctx.correction ? correctionTail(raw) : raw)
  if (!s || s.split(/\s+/).length > 3 || /\d/.test(s)) return null
  return { value: restoreCase(s, raw), clarify: 'low_confidence' }
}

const YEAR_WORDS = ['year', 'yr', 'saal', 'sal', 'varsh', 'वर्ष', 'साल', 'ವರ್ಷ', 'ವರ್ಷದಲ್ಲಿ', 'ವರ್ಷದ']
const SEM_WORDS = ['semester', 'sem', 'सेमेस्टर', 'ಸೆಮಿಸ್ಟರ್', 'ಸೆಮ್']

function extractYearOfStudy(raw: string, ctx: ExtractContext): Extraction | null {
  const { tokens, nums } = numberTokens(raw)
  const isYearWord = (t: string) => YEAR_WORDS.some((w) => t === w || (hasIndicScript(w) && t.startsWith(w)))
  const isSemWord = (t: string) => SEM_WORDS.includes(t)
  const small = (i: number) => {
    const n = nums[i]
    return n && ['digits', 'unit', 'teen'].includes(n.kind) && Number.isInteger(n.value) ? n.value : null
  }
  for (let i = 0; i < tokens.length; i++) {
    if (isSemWord(tokens[i])) {
      const v = small(i - 1) ?? small(i + 1)
      if (v && v >= 1 && v <= 10) return { value: String(Math.ceil(v / 2)), clarify: 'semester', detail: String(v) }
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    if (!isYearWord(tokens[i])) continue
    if (tokens[i - 1] === 'final' || tokens[i - 1] === 'last' || tokens[i - 1] === 'ಕೊನೆಯ' || tokens[i - 1] === 'अंतिम') return { value: '', clarify: 'final_year' }
    const v = small(i - 1) ?? small(i - 2) ?? small(i + 1)
    if (v && v >= 1 && v <= 5) return { value: String(v) }
  }
  if (ctx.expected) {
    // A lone ordinal ("second", "दूसरा", "ಎರಡನೇ") when we asked for the year.
    const vals = nums.map((_, i) => small(i)).filter((v): v is number => v !== null && v >= 1 && v <= 5)
    const ordinal = tokens.some((t) => /^(first|second|third|fourth|fifth)$|^(पहला|दूसरा|तीसरा|चौथा|पहले|दूसरे|तीसरे|चौथे)$|ನೇ$/.test(t))
    if (vals.length === 1 && (ordinal || tokens.length <= 2)) return { value: String(vals[0]) }
  }
  return null
}

function extractCourse(raw: string, ctx: ExtractContext): Extraction | null {
  const c = canonical(raw)
  const course = COURSES.find((k) => k.pattern.test(c))
  if (course) {
    const subj = findConcept(raw, SUBJECTS)
    return { value: subj && subj.concept.value !== course.value ? `${course.value} (${subj.concept.value})` : course.value }
  }
  if (!ctx.expected && !ctx.correction) return null
  // Free text fallback, with any "second year" phrase removed.
  let s = stripFillers(ctx.correction ? correctionTail(raw) : raw)
  s = s.replace(/\b(first|second|third|fourth|fifth|final|last|1|2|3|4|5)\s+(year|yr|sem|semester)\b.*$/, '').trim()
  s = s.replace(/\s+(in|and)$/, '').trim()
  if (!s || s.split(/\s+/).length > 6) return null
  return { value: restoreCase(s, raw), clarify: 'low_confidence' }
}

function extractConsent(raw: string, ctx: ExtractContext): Extraction | null {
  if (!ctx.expected) return null
  if (hasCue(raw, NO) || hasCue(raw, ['not', "don't", 'dont', 'do not', 'disagree', 'नहीं', 'ಒಪ್ಪುವುದಿಲ್ಲ', 'ಒಪ್ಪಲ್ಲ'])) return null
  if (hasCue(raw, AGREE) || hasCue(raw, YES)) return { value: 'agreed' }
  return null
}

function extractChoice(field: FieldDef, raw: string): Extraction | null {
  const opts = field.options ?? []
  const hay = searchable(raw)
  let best: { value: string; len: number } | null = null
  for (const o of opts) {
    for (const cue of o.cues) {
      const indic = hasIndicScript(cue)
      if (indic ? hay.includes(cue) : hay.includes(` ${cue} `)) {
        if (!best || cue.length > best.len) best = { value: o.value, len: cue.length }
      }
    }
  }
  return best ? { value: best.value } : null
}

function extractNumber(raw: string, ctx: ExtractContext): Extraction | null {
  if (!ctx.expected && !ctx.correction) return null
  const spans = parseAmounts(raw)
  if (!spans.length) return null
  return { value: String(spans[spans.length - 1].value) }
}

export function extractField(field: FieldDef, raw: string, ctx: ExtractContext): Extraction | null {
  switch (field.type) {
    case 'name':
    case 'text':
      if (field.id === 'course') return extractCourse(raw, ctx)
      return extractFreeText(field, raw, ctx)
    case 'date':
      return extractDate(raw, ctx)
    case 'money':
      return extractMoney(raw, ctx)
    case 'phone':
      return extractPhone(raw, ctx)
    case 'email':
      return extractEmail(raw, ctx)
    case 'occupation':
      return extractOccupation(raw, ctx)
    case 'district':
      return extractDistrict(raw, ctx)
    case 'year':
      return extractYearOfStudy(raw, ctx)
    case 'consent':
      return extractConsent(raw, ctx)
    case 'choice':
      return extractChoice(field, raw)
    case 'number':
      return extractNumber(raw, ctx)
  }
}

export { findCue, tokenize }
