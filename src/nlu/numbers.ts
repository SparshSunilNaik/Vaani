/**
 * Multilingual number grammar.
 *
 * Covers English, Hindi (Devanagari and romanised), Kannada (including fused
 * compounds such as ಇಪ್ಪತ್ತೈದು) and digits as emitted by speech engines.
 * Understands the Indian system (hazaar / lakh / crore, ಸಾವಿರ / ಲಕ್ಷ / ಕೋಟಿ)
 * plus fractions such as "dedh lakh", "saade teen lakh", "ಒಂದೂವರೆ ಲಕ್ಷ".
 */
import { tokenize } from './normalize'

type Kind = 'digits' | 'unit' | 'teen' | 'tens' | 'compound' | 'hundred' | 'mult' | 'fraction' | 'prefix' | 'point' | 'and' | 'oh' | 'repeat'

export interface NumTok {
  kind: Kind
  value: number
  raw: string
  index: number
}

const LEX = new Map<string, { kind: Kind; value: number }>()
const add = (kind: Kind, value: number, ...words: string[]) => words.forEach((w) => LEX.set(w, { kind, value }))

// ---------- English ----------
;['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].forEach((w, i) => add('unit', i, w))
add('unit', 0, 'nil')
;['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'].forEach((w, i) =>
  add('teen', 10 + i, w),
)
;['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'].forEach((w, i) => add('tens', 20 + i * 10, w))
add('tens', 40, 'fourty')
add('hundred', 100, 'hundred', 'hundreds')
add('mult', 1000, 'thousand', 'thousands', 'k')
add('mult', 100000, 'lakh', 'lakhs', 'lac', 'lacs', 'lakhs', 'laakh', 'lack')
add('mult', 10000000, 'crore', 'crores')
add('mult', 1000000, 'million')
add('point', 0, 'point', 'dot')
add('and', 0, 'and', 'aur', 'और', 'ಮತ್ತು')
add('oh', 0, 'oh', 'o')
add('repeat', 2, 'double')
add('repeat', 3, 'triple')
add('fraction', 0.5, 'half')
// English ordinals (dates, year of study)
;[
  ['first', 1], ['second', 2], ['third', 3], ['fourth', 4], ['fifth', 5], ['sixth', 6], ['seventh', 7], ['eighth', 8], ['ninth', 9],
].forEach(([w, v]) => add('unit', v as number, w as string))
;[
  ['tenth', 10], ['eleventh', 11], ['twelfth', 12], ['thirteenth', 13], ['fourteenth', 14], ['fifteenth', 15], ['sixteenth', 16],
  ['seventeenth', 17], ['eighteenth', 18], ['nineteenth', 19],
].forEach(([w, v]) => add('teen', v as number, w as string))
add('tens', 20, 'twentieth')
add('tens', 30, 'thirtieth')

// ---------- Hindi: 1–100 (romanised + Devanagari) ----------
const HINDI: [number, string[]][] = [
  [0, ['shunya', 'शून्य']],
  [1, ['ek', 'एक']], [2, ['do', 'दो']], [3, ['teen', 'तीन']], [4, ['char', 'chaar', 'चार']], [5, ['paanch', 'panch', 'पांच']],
  [6, ['chhah', 'chhe', 'chah', 'che', 'छह', 'छः', 'छे']], [7, ['saat', 'सात']], [8, ['aath', 'आठ']], [9, ['nau', 'नौ']], [10, ['das', 'दस']],
  [11, ['gyarah', 'gyara', 'ग्यारह']], [12, ['barah', 'bara', 'बारह']], [13, ['terah', 'tera', 'तेरह']], [14, ['chaudah', 'chauda', 'चौदह']],
  [15, ['pandrah', 'pandra', 'पंद्रह', 'पन्द्रह']], [16, ['solah', 'sola', 'सोलह']], [17, ['satrah', 'satra', 'सत्रह']],
  [18, ['atharah', 'athara', 'अठारह']], [19, ['unnis', 'unees', 'उन्नीस']], [20, ['bees', 'bis', 'बीस']],
  [21, ['ikkis', 'इक्कीस']], [22, ['baais', 'bais', 'बाईस']], [23, ['teis', 'tees', 'तेईस']], [24, ['chaubis', 'चौबीस']],
  [25, ['pachchis', 'pachis', 'पच्चीस']], [26, ['chhabbis', 'छब्बीस']], [27, ['sattais', 'सत्ताईस']], [28, ['atthais', 'अट्ठाईस']],
  [29, ['untis', 'उनतीस']], [30, ['tees', 'tis', 'तीस']],
  [31, ['ikattis', 'इकतीस']], [32, ['battis', 'बत्तीस']], [33, ['taintis', 'तैंतीस']], [34, ['chautis', 'चौंतीस']], [35, ['paintis', 'पैंतीस']],
  [36, ['chhattis', 'छत्तीस']], [37, ['saintis', 'सैंतीस']], [38, ['artis', 'अड़तीस', 'अडतीस']], [39, ['untalis', 'उनतालीस']], [40, ['chalis', 'chaalis', 'चालीस']],
  [41, ['iktalis', 'इकतालीस']], [42, ['bayalis', 'बयालीस']], [43, ['taintalis', 'तैंतालीस']], [44, ['chavalis', 'चवालीस']], [45, ['paintalis', 'पैंतालीस']],
  [46, ['chhiyalis', 'छियालीस']], [47, ['saintalis', 'सैंतालीस']], [48, ['artalis', 'अड़तालीस', 'अडतालीस']], [49, ['unchas', 'उनचास']], [50, ['pachaas', 'pachas', 'पचास']],
  [51, ['ikyavan', 'इक्यावन']], [52, ['bavan', 'बावन']], [53, ['tirpan', 'तिरपन']], [54, ['chauvan', 'चौवन']], [55, ['pachpan', 'पचपन']],
  [56, ['chhappan', 'छप्पन']], [57, ['sattavan', 'सत्तावन']], [58, ['atthavan', 'अट्ठावन']], [59, ['unsath', 'उनसठ']], [60, ['saath', 'sath', 'साठ']],
  [61, ['iksath', 'इकसठ']], [62, ['baasath', 'बासठ']], [63, ['tirsath', 'तिरसठ']], [64, ['chausath', 'चौंसठ']], [65, ['painsath', 'पैंसठ']],
  [66, ['chhiyasath', 'छियासठ']], [67, ['sarsath', 'सड़सठ', 'सडसठ']], [68, ['arsath', 'अड़सठ', 'अडसठ']], [69, ['unhattar', 'उनहत्तर']], [70, ['sattar', 'सत्तर']],
  [71, ['ikhattar', 'इकहत्तर']], [72, ['bahattar', 'बहत्तर']], [73, ['tihattar', 'तिहत्तर']], [74, ['chauhattar', 'चौहत्तर']], [75, ['pachhattar', 'pachattar', 'पचहत्तर']],
  [76, ['chhihattar', 'छिहत्तर']], [77, ['satattar', 'सतहत्तर']], [78, ['athattar', 'अठहत्तर']], [79, ['unasi', 'उन्यासी', 'उनासी']], [80, ['assi', 'अस्सी']],
  [81, ['ikyasi', 'इक्यासी']], [82, ['bayasi', 'बयासी']], [83, ['tirasi', 'तिरासी']], [84, ['chaurasi', 'चौरासी']], [85, ['pachasi', 'पचासी']],
  [86, ['chhiyasi', 'छियासी']], [87, ['sattasi', 'सत्तासी']], [88, ['atthasi', 'अट्ठासी']], [89, ['navasi', 'नवासी']], [90, ['nabbe', 'nabbey', 'नब्बे']],
  [91, ['ikyanve', 'इक्यानवे']], [92, ['baanve', 'बानवे']], [93, ['tiranve', 'तिरानवे']], [94, ['chauranve', 'चौरानवे']], [95, ['pachanve', 'पचानवे']],
  [96, ['chhiyanve', 'छियानवे']], [97, ['sattanve', 'सत्तानवे']], [98, ['atthanve', 'अट्ठानवे']], [99, ['ninyanve', 'निन्यानवे']],
]
for (const [v, words] of HINDI) {
  const kind: Kind = v < 10 ? 'unit' : v < 20 ? 'teen' : v % 10 === 0 ? 'tens' : 'compound'
  // 'tees' is ambiguous (23 / 30); prefer 30, the common reading.
  words.forEach((w) => {
    if (w === 'tees' && v === 23) return
    add(kind, v, w)
  })
}
add('hundred', 100, 'sau', 'सौ')
add('mult', 1000, 'hazaar', 'hazar', 'hajar', 'hajaar', 'hazzar', 'हजार')
add('mult', 100000, 'लाख')
add('mult', 10000000, 'karod', 'karor', 'करोड', 'करोड़')
add('fraction', 1.5, 'dedh', 'derh', 'डेढ', 'डेढ़')
add('fraction', 2.5, 'dhai', 'dhaai', 'ढाई')
add('prefix', 0.5, 'saade', 'sade', 'saadhe', 'साढ़े', 'साढे')
add('prefix', 0.25, 'sawa', 'sava', 'सवा')
add('prefix', -0.25, 'paune', 'पौने')
// Hindi ordinals for year-of-study
add('unit', 1, 'pehla', 'pehle', 'pahla', 'पहला', 'पहले', 'प्रथम')
add('unit', 2, 'doosra', 'dusra', 'doosre', 'dusre', 'दूसरा', 'दूसरे', 'द्वितीय')
add('unit', 3, 'teesra', 'tisra', 'teesre', 'तीसरा', 'तीसरे', 'तृतीय')
add('unit', 4, 'chautha', 'chauthe', 'चौथा', 'चौथे', 'चतुर्थ')
add('unit', 5, 'paanchva', 'paanchvan', 'पांचवा', 'पांचवां', 'पांचवें')

// ---------- Kannada ----------
const KN_UNITS = ['ಸೊನ್ನೆ', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು']
KN_UNITS.forEach((w, i) => add('unit', i, w))
add('unit', 9, 'ಒಂಭತ್ತು')
add('unit', 1, 'ಒಂದೇ', 'ಮೊದಲ', 'ಮೊದಲನೇ', 'ಮೊದಲನೆಯ', 'ಒಂದನೇ')
add('unit', 2, 'ಎರಡನೇ', 'ಎರಡನೆಯ')
add('unit', 3, 'ಮೂರನೇ', 'ಮೂರನೆಯ')
add('unit', 4, 'ನಾಲ್ಕನೇ', 'ನಾಲ್ಕನೆಯ')
add('unit', 5, 'ಐದನೇ', 'ಐದನೆಯ')
const KN_TEENS = ['ಹತ್ತು', 'ಹನ್ನೊಂದು', 'ಹನ್ನೆರಡು', 'ಹದಿಮೂರು', 'ಹದಿನಾಲ್ಕು', 'ಹದಿನೈದು', 'ಹದಿನಾರು', 'ಹದಿನೇಳು', 'ಹದಿನೆಂಟು', 'ಹತ್ತೊಂಬತ್ತು']
KN_TEENS.forEach((w, i) => add('teen', 10 + i, w))
const KN_TENS: [number, string][] = [
  [20, 'ಇಪ್ಪತ್ತ'], [30, 'ಮೂವತ್ತ'], [40, 'ನಲವತ್ತ'], [50, 'ಐವತ್ತ'], [60, 'ಅರವತ್ತ'], [70, 'ಎಪ್ಪತ್ತ'], [80, 'ಎಂಬತ್ತ'], [90, 'ತೊಂಬತ್ತ'],
]
const KN_FUSED: [number, string][] = [[1, 'ೊಂದು'], [2, 'ೆರಡು'], [5, 'ೈದು'], [6, 'ಾರು'], [7, 'ೇಳು'], [8, 'ೆಂಟು'], [9, 'ೊಂಬತ್ತು']]
for (const [t, stem] of KN_TENS) {
  const variants = [stem]
  if (stem.includes('ಬ')) variants.push(stem.replace('ಬ', 'ಭ')) // ಎಂಭತ್ತು / ತೊಂಭತ್ತು
  for (const s of variants) {
    add('tens', t, s + 'ು')
    for (const [u, suf] of KN_FUSED) add('compound', t + u, s + suf)
    const cut = s.slice(0, -1) // drop final ತ → ...ತ್
    add('compound', t + 3, cut + 'ಮೂರು', s + '್ಮೂರು')
    add('compound', t + 4, cut + 'ನಾಲ್ಕು', s + '್ನಾಲ್ಕು')
  }
}
add('hundred', 100, 'ನೂರು', 'ನೂರ', 'ನೂರಾ')
;[[200, 'ಇನ್ನೂರು'], [300, 'ಮುನ್ನೂರು'], [400, 'ನಾನೂರು'], [500, 'ಐನೂರು'], [600, 'ಆರುನೂರು'], [700, 'ಏಳುನೂರು'], [800, 'ಎಂಟುನೂರು'], [900, 'ಒಂಬೈನೂರು']].forEach(
  ([v, w]) => {
    add('compound', v as number, w as string)
    add('compound', v as number, (w as string).slice(0, -1)) // ಇನ್ನೂರ (joined form)
  },
)
add('fraction', 1.5, 'ಒಂದೂವರೆ')
add('fraction', 2.5, 'ಎರಡೂವರೆ')
add('fraction', 3.5, 'ಮೂರೂವರೆ')

/** Kannada multiplier stems; tokens like ಸಾವಿರದ / ಲಕ್ಷದ / ಸಾವಿರ ರೂಪಾಯಿ */
const KN_MULT: [string, number][] = [['ಸಾವಿರ', 1000], ['ಲಕ್ಷ', 100000], ['ಕೋಟಿ', 10000000]]
// Devanagari transliterations of English words commonly produced by hi-IN recognisers.
add('mult', 1000, 'थाउजेंड', 'थाउसेंड', 'ಥೌಸಂಡ್')

function lookup(tok: string): { kind: Kind; value: number } | null {
  if (/^\d+(\.\d+)?$/.test(tok)) return { kind: 'digits', value: parseFloat(tok) }
  const hit = LEX.get(tok)
  if (hit) return hit
  for (const [stem, v] of KN_MULT) if (tok.startsWith(stem)) return { kind: 'mult', value: v }
  // Kannada inflection: ಎಂಬತ್ತರ, ಐದರ, ಹತ್ತರ… strip common case suffixes and retry
  const stripped = tok.replace(/(ರ|ದ|ಕ್ಕೆ|ರಷ್ಟು|ರೂಪಾಯಿ)$/, '')
  if (stripped !== tok) {
    const s2 = LEX.get(stripped) ?? LEX.get(stripped + 'ು')
    if (s2) return s2
  }
  return null
}

/** Split fused Kannada tokens like "ಎಂಬತ್ತುಸಾವಿರ" around multiplier stems. */
function splitFused(tokens: string[]): string[] {
  const out: string[] = []
  for (const t of tokens) {
    let done = false
    for (const [stem] of KN_MULT) {
      const i = t.indexOf(stem)
      if (i > 0) {
        out.push(t.slice(0, i), t.slice(i))
        done = true
        break
      }
    }
    if (!done) out.push(t)
  }
  return out
}

export function numberTokens(text: string): { tokens: string[]; nums: (NumTok | null)[] } {
  const tokens = splitFused(tokenize(text))
  const nums = tokens.map((raw, index) => {
    const l = lookup(raw)
    return l ? { ...l, raw, index } : null
  })
  return { tokens, nums }
}

export interface NumberSpan {
  value: number
  start: number
  end: number // exclusive
  hasMultiplier: boolean
  hasWords: boolean
}

/**
 * Parse cardinal amounts ("one lakh twenty thousand", "assi hazaar",
 * "80 ಸಾವಿರ", "1.5 lakh", "saade teen lakh"). Returns every span found.
 */
export function parseAmounts(text: string): NumberSpan[] {
  const { nums } = numberTokens(text)
  const spans: NumberSpan[] = []
  let i = 0
  while (i < nums.length) {
    const n = nums[i]
    if (!n || n.kind === 'and' || n.kind === 'oh' || n.kind === 'point' || n.kind === 'repeat') {
      i++
      continue
    }
    const start = i
    let total = 0
    let current = 0
    let last: Kind | null = null
    let hasMultiplier = false
    let hasWords = false
    let prefix = 0
    let any = false
    for (; i < nums.length; i++) {
      const t = nums[i]
      if (!t) break
      if (t.kind === 'and') {
        const nx = nums[i + 1]
        if (any && nx && nx.kind !== 'and') continue
        break
      }
      if (t.kind === 'oh' || t.kind === 'repeat') break
      if (t.kind !== 'digits') hasWords = true
      if (t.kind === 'point') {
        const nx = nums[i + 1]
        if (!nx || !any) break
        // "one point two" → 1.2 ; digits after point become decimals
        let frac = ''
        let j = i + 1
        while (j < nums.length && nums[j] && (nums[j]!.kind === 'unit' || nums[j]!.kind === 'digits')) {
          frac += String(nums[j]!.value)
          j++
        }
        if (!frac) break
        current = parseFloat(`${current}.${frac}`)
        i = j - 1
        last = 'digits'
        continue
      }
      if (t.kind === 'prefix') {
        if (any && last !== 'mult') break
        prefix = t.value
        continue
      }
      if (t.kind === 'mult') {
        if (!any && !prefix) break
        total += ((current || 1) + prefix) * t.value
        current = 0
        prefix = 0
        hasMultiplier = true
        last = 'mult'
        any = true
        continue
      }
      if (t.kind === 'hundred') {
        current = ((current || 1) + prefix) * 100
        prefix = 0
        last = 'hundred'
        any = true
        continue
      }
      // value-bearing token
      if (any) {
        const okAfterTens = last === 'tens' && (t.kind === 'unit') && current % 10 === 0 && t.value < 10
        const okAfterBig = last === 'mult' || last === 'hundred'
        if (!okAfterTens && !okAfterBig) break
        if (okAfterBig && last === 'hundred' && current % 100 !== 0) break
      }
      current += t.value
      last = t.kind === 'compound' || t.kind === 'fraction' ? 'digits' : t.kind
      any = true
    }
    if (any) {
      const value = Math.round((total + current + (prefix && !total && !current ? 0 : 0)) * 100) / 100
      spans.push({ value, start, end: i, hasMultiplier, hasWords })
    }
    if (i === start) i++
  }
  return spans
}

/** Concatenate spoken digits: "nine eight double four…" → "98844…". Used for phone numbers. */
export function parseDigitString(text: string): string {
  const { nums } = numberTokens(text)
  let out = ''
  for (let i = 0; i < nums.length; i++) {
    const t = nums[i]
    if (!t) continue
    if (t.kind === 'repeat') {
      const nx = nums[i + 1]
      if (nx && (nx.kind === 'unit' || nx.kind === 'digits')) {
        out += String(nx.value).repeat(t.value)
        i++
      }
      continue
    }
    if (t.kind === 'oh') {
      out += '0'
      continue
    }
    if (t.kind === 'digits') out += t.raw
    else if (t.kind === 'unit' && t.value <= 9) out += String(t.value)
    else if (t.kind === 'teen' || t.kind === 'compound') out += String(t.value)
    else if (t.kind === 'tens') {
      const nx = nums[i + 1]
      if (nx && nx.kind === 'unit' && nx.value > 0 && nx.value <= 9) {
        out += String(t.value + nx.value)
        i++
      } else out += String(t.value)
    } else if (t.kind === 'hundred') out += '00'
    else if (t.kind === 'mult' && t.value === 1000) out += '000'
  }
  return out
}

/** Parse a spoken year: "2005", "two thousand five", "nineteen ninety nine", "twenty oh five", "do hazaar paanch". */
export function parseYear(text: string): number | null {
  const { nums } = numberTokens(text)
  // Pattern: two two-digit groups ("nineteen ninety nine", "twenty oh five", "twenty twenty")
  for (let i = 0; i < nums.length - 1; i++) {
    const a = nums[i]
    const b = nums[i + 1]
    if (!a || !b) continue
    if ((a.kind === 'teen' || a.kind === 'tens') && (a.value === 19 || a.value === 20)) {
      let rest: number | null = null
      if (b.kind === 'oh') {
        const c = nums[i + 2]
        if (c && c.kind === 'unit') rest = c.value
      } else if (b.kind === 'tens') {
        const c = nums[i + 2]
        rest = b.value + (c && c.kind === 'unit' && c.value > 0 ? c.value : 0)
      } else if (b.kind === 'teen' || b.kind === 'compound') rest = b.value
      if (rest !== null) return a.value * 100 + rest
    }
  }
  for (const s of parseAmounts(text)) {
    if (s.value >= 1900 && s.value <= 2100 && Number.isInteger(s.value)) return s.value
  }
  return null
}
