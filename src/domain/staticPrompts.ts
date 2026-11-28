/**
 * Texts that contain no user data (question prompts, introductions, fixed
 * phrases). Only these may be cached as synthesized audio.
 */
import type { Lang } from './types'
import { FORMS } from './forms'
import { M, say } from './messages'

const cache = new Map<Lang, string[]>()

function staticTexts(lang: Lang): string[] {
  let list = cache.get(lang)
  if (list) return list
  const set = new Set<string>()
  for (const f of FORMS) {
    for (const q of f.questions) set.add(q.prompt[lang])
    set.add(say('intro', lang, { form: f.title[lang] }))
  }
  for (const key of Object.keys(M) as (keyof typeof M)[]) {
    if (M[key][lang].length === 0) set.add(say(key, lang))
  }
  list = [...set].sort((a, b) => b.length - a.length)
  cache.set(lang, list)
  return list
}

/** True if `text` is one static prompt or a space-joined sequence of them. */
export function isStaticPrompt(text: string, lang: Lang): boolean {
  let rest = text.trim()
  if (!rest) return false
  for (let guard = 0; guard < 4 && rest; guard++) {
    const hit = staticTexts(lang).find((s) => rest.startsWith(s))
    if (!hit) return false
    rest = rest.slice(hit.length).trim()
  }
  return rest === ''
}
