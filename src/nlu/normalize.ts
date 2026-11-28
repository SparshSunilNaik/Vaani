/**
 * Text normalisation shared by every extractor.
 *
 * Speech engines return text in different shapes: "₹80,000", "80 हज़ार",
 * "೮೦ ಸಾವಿರ", "80k". We normalise script-level variation (Indic digits,
 * nukta, chandrabindu), currency symbols and digit grouping before any
 * interpretation happens, so extractors only deal with one canonical form.
 */

const DEVANAGARI_ZERO = 0x0966
const KANNADA_ZERO = 0x0ce6

export function asciiDigits(s: string): string {
  let out = ''
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (c >= DEVANAGARI_ZERO && c <= DEVANAGARI_ZERO + 9) out += String(c - DEVANAGARI_ZERO)
    else if (c >= KANNADA_ZERO && c <= KANNADA_ZERO + 9) out += String(c - KANNADA_ZERO)
    else out += ch
  }
  return out
}

/** Light canonicalisation; preserves punctuation needed by email/course detection. */
export function canonical(raw: string): string {
  let s = raw.normalize('NFC')
  s = asciiDigits(s)
  s = s.replace(/़/g, '') // nukta: ज़ → ज
  s = s.replace(/ँ/g, 'ं') // chandrabindu → anusvara: पाँच → पांच
  s = s.replace(/[​-‍﻿]/g, '') // zero-width joiners
  s = s.toLowerCase()
  s = s.replace(/(\d),(?=\d)/g, '$1') // 80,000 → 80000 ; 1,20,000 → 120000
  s = s.replace(/₹\s*/g, ' rupees ')
  s = s.replace(/\brs\.?\s*(?=\d)/g, ' rupees ')
  s = s.replace(/\binr\s*(?=\d)/g, ' rupees ')
  s = s.replace(/(\d)\s*(st|nd|rd|th)\b/g, '$1') // 12th → 12
  s = s.replace(/(\d)(k)\b/g, '$1 k') // 80k → 80 k
  s = s.replace(/(\d)([a-zऀ-ॿಀ-೿]{2,})/g, '$1 $2') // 80thousand → 80 thousand
  return s.replace(/\s+/g, ' ').trim()
}

/** Tokens for lexical matching: punctuation removed, decimals kept. */
export function tokenize(raw: string): string[] {
  const s = canonical(raw)
    .replace(/(\d)\.(\d)/g, '$1\u0000$2') // protect decimals
    .replace(/[.,!?;:।|"“”'‘’()\[\]{}\-–—/\\]+/g, ' ')
    .replace(/\u0000/g, '.')
  return s.split(/\s+/).filter(Boolean)
}

/** Normalised, single-spaced text with punctuation removed, padded for phrase search. */
export function searchable(raw: string): string {
  return ` ${tokenize(raw).join(' ')} `
}

/** Does the text contain any of the cue phrases (as whole words for Latin, substring for Indic)? */
export function hasCue(text: string, cues: string[]): boolean {
  return findCue(text, cues) !== null
}

const INDIC = /[ऀ-ॿಀ-೿]/

export function findCue(text: string, cues: string[]): string | null {
  const hay = searchable(text)
  let best: string | null = null
  for (const cue of cues) {
    const c = cue.toLowerCase()
    const hit = INDIC.test(c) ? hay.includes(c) : hay.includes(` ${c} `)
    if (hit && (best === null || c.length > best.length)) best = c
  }
  return best
}

export function titleCase(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
}

export function isLatin(s: string): boolean {
  return !INDIC.test(s)
}

export function hasIndicScript(s: string): boolean {
  return INDIC.test(s)
}
