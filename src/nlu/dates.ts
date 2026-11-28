import { canonical, tokenize } from './normalize'
import { numberTokens, parseYear } from './numbers'

const MONTHS: [number, string[]][] = [
  [1, ['january', 'jan', 'janvari', 'जनवरी', 'ಜನವರಿ']],
  [2, ['february', 'feb', 'farvari', 'फरवरी', 'ಫೆಬ್ರವರಿ', 'ಫೆಬ್ರುವರಿ']],
  [3, ['march', 'mar', 'मार्च', 'ಮಾರ್ಚ್', 'ಮಾರ್ಚ']],
  [4, ['april', 'apr', 'अप्रैल', 'ಏಪ್ರಿಲ್', 'ಎಪ್ರಿಲ್']],
  [5, ['may', 'मई', 'ಮೇ']],
  [6, ['june', 'jun', 'जून', 'ಜೂನ್']],
  [7, ['july', 'jul', 'जुलाई', 'ಜುಲೈ']],
  [8, ['august', 'aug', 'अगस्त', 'ಆಗಸ್ಟ್', 'ಆಗಷ್ಟ್']],
  [9, ['september', 'sep', 'sept', 'सितंबर', 'सितम्बर', 'ಸೆಪ್ಟೆಂಬರ್']],
  [10, ['october', 'oct', 'अक्टूबर', 'अक्तूबर', 'ಅಕ್ಟೋಬರ್']],
  [11, ['november', 'nov', 'नवंबर', 'नवम्बर', 'ನವೆಂಬರ್']],
  [12, ['december', 'dec', 'दिसंबर', 'दिसम्बर', 'ಡಿಸೆಂಬರ್']],
]
const MONTH_LOOKUP = new Map<string, number>()
MONTHS.forEach(([m, ws]) => ws.forEach((w) => MONTH_LOOKUP.set(w, m)))

function monthOf(tok: string): number | null {
  if (MONTH_LOOKUP.has(tok)) return MONTH_LOOKUP.get(tok)!
  // Kannada inflection: ಮಾರ್ಚ್‌ನ, ಜನವರಿಯ
  for (const [w, m] of MONTH_LOOKUP) if (/[ಀ-೿]/.test(w) && tok.startsWith(w)) return m
  return null
}

export interface DateResult {
  iso: string | null
  /** Set when the date is partial or invalid. */
  problem?: 'missing_year' | 'missing_day' | 'invalid'
  partial?: { day?: number; month?: number; year?: number }
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

export function isValidDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

function build(day?: number, month?: number, year?: number): DateResult {
  if (day === undefined || month === undefined) return { iso: null, problem: 'missing_day', partial: { day, month, year } }
  if (year === undefined) return { iso: null, problem: 'missing_year', partial: { day, month } }
  if (!isValidDate(year, month, day)) return { iso: null, problem: 'invalid', partial: { day, month, year } }
  return { iso: `${year}-${pad(month)}-${pad(day)}` }
}

/**
 * Parse a spoken or typed date. Numeric dates are read day-first (Indian
 * convention); the read-back confirmation resolves any residual ambiguity.
 */
export function parseDate(raw: string): DateResult | null {
  const c = canonical(raw)
  // 12/03/2005, 12-3-2005, 12.03.2005, 2005-03-12
  const iso = c.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/)
  if (iso) return build(+iso[3], +iso[2], +iso[1])
  const dmy = c.match(/\b(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2,4})\b/)
  if (dmy) {
    let y = +dmy[3]
    if (dmy[3].length === 2) y += y > 30 ? 1900 : 2000
    return build(+dmy[1], +dmy[2], y)
  }

  const tokens = tokenize(raw)
  const monthIdx = tokens.findIndex((t) => monthOf(t) !== null)
  if (monthIdx === -1) return null
  const month = monthOf(tokens[monthIdx])!
  const before = tokens.slice(Math.max(0, monthIdx - 4), monthIdx).join(' ')
  const after = tokens.slice(monthIdx + 1).join(' ')

  const dayFrom = (s: string, fromEnd: boolean): number | undefined => {
    const { nums } = numberTokens(s)
    const vals: number[] = []
    for (let i = 0; i < nums.length; i++) {
      const n = nums[i]
      if (!n) continue
      if (n.kind === 'tens' && nums[i + 1]?.kind === 'unit' && nums[i + 1]!.value > 0) {
        vals.push(n.value + nums[i + 1]!.value)
        i++
      } else if (['digits', 'unit', 'teen', 'tens', 'compound'].includes(n.kind)) vals.push(n.value)
    }
    const ok = vals.filter((v) => v >= 1 && v <= 31 && Number.isInteger(v))
    if (!ok.length) return undefined
    return fromEnd ? ok[ok.length - 1] : ok[0]
  }

  // "12 March 2005" / "12th of March" / "March 12, 2005" / "ಮಾರ್ಚ್ 12 2005"
  let day = dayFrom(before, true)
  let year = parseYear(after) ?? undefined
  if (day === undefined) {
    // day after month: take the first small number after the month that is not part of the year
    const afterToks = tokens.slice(monthIdx + 1)
    for (let k = 1; k <= Math.min(3, afterToks.length); k++) {
      const head = afterToks.slice(0, k).join(' ')
      const d = dayFrom(head, false)
      if (d !== undefined) {
        day = d
        const restYear = parseYear(afterToks.slice(k).join(' '))
        year = restYear ?? (year !== undefined && year !== d ? year : undefined)
        break
      }
    }
  }
  if (year === undefined) {
    const y = parseYear(before)
    if (y) year = y
  }
  return build(day, month, year)
}

export function ageOn(isoDob: string, today: Date): number {
  const [y, m, d] = isoDob.split('-').map(Number)
  let age = today.getFullYear() - y
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age--
  return age
}

export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
