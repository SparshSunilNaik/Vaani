/**
 * Scores recorded transcripts with Vaani's real dialogue engine.
 *   npx vitest run --config vitest.eval.config.ts
 * Reads eval/results/*.json  ({ provider, path, items: [{ id, transcript, latencyMs?, error? }] })
 * plus a "parser baseline" computed from the corpus ground-truth text.
 * Writes eval/results/SUMMARY.md. No network access.
 */
import { it } from 'vitest'
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { newSession, reduce, type Event, type Session } from '../src/domain/session'
import { scholarshipForm } from '../src/domain/forms'
import type { Lang } from '../src/domain/types'

interface Item {
  id: string
  lang: Lang
  text: string
  question: string
  after?: string
  expect: Record<string, string>
  tags: string[]
}
interface Run {
  provider: string
  path: string
  items: { id: string; transcript: string | null; latencyMs?: number; error?: string | null }[]
}

const ROOT = resolve(__dirname, '..')
const corpus: Item[] = JSON.parse(readFileSync(resolve(ROOT, 'scripts/speech-corpus.json'), 'utf8')).items
const CRITICAL = ['annualIncome', 'mobile', 'dateOfBirth']
const NOW = Date.UTC(2026, 10, 28, 10)

function sessionFor(item: Item): Session {
  let s = ([
    { type: 'START' },
    { type: 'CHOOSE_LANGUAGE', lang: item.lang },
    { type: 'CHOOSE_FORM', formId: scholarshipForm.id },
    { type: 'BEGIN_INTERVIEW', now: NOW },
  ] as Event[]).reduce(reduce, newSession())
  if (item.after === 'family-confirmed') {
    const prov = { kind: 'typed' as const, utterance: 'setup', at: NOW }
    s = {
      ...s,
      fields: {
        ...s.fields,
        guardianOccupation: { ...s.fields.guardianOccupation, value: 'Farmer (Father)', status: 'confirmed', provenance: prov },
        annualIncome: { ...s.fields.annualIncome, value: '80000', status: 'confirmed', provenance: prov },
      },
    }
  }
  return { ...s, questionId: item.question, awaiting: null }
}

/** Value Vaani would hold after the user says "yes" to its read-back / clarification. */
function extracted(s: Session, id: string): string | null {
  const f = s.fields[id]
  if (s.awaiting?.kind === 'clarify' && s.awaiting.fieldId === id && s.awaiting.candidate) return s.awaiting.candidate
  return f.value
}

function score(item: Item, transcript: string | null) {
  // A missing transcript counts as a miss for every expected field, including critical ones
  // (an earlier version dropped them from the critical denominator, which flattered failed runs).
  if (!transcript) {
    const n = Object.keys(item.expect).filter((k) => CRITICAL.includes(k)).length
    return { fields: 0, total: Object.keys(item.expect).length, critical: { ok: 0, n }, correction: item.tags.includes('correction') ? false : null, detail: 'no transcript' }
  }
  const before = sessionFor(item)
  const s = reduce(before, { type: 'UTTERANCE', text: transcript, source: 'speech', now: NOW })
  let ok = 0
  const crit = { ok: 0, n: 0 }
  const misses: string[] = []
  for (const [k, v] of Object.entries(item.expect)) {
    const got = extracted(s, k)
    const hit = got === v
    if (hit) ok++
    else misses.push(`${k}=${got ?? '∅'}`)
    if (CRITICAL.includes(k)) {
      crit.n++
      if (hit) crit.ok++
    }
  }
  let correction: boolean | null = null
  if (item.tags.includes('correction')) {
    correction = extracted(s, 'annualIncome') === '90000' && s.fields.guardianOccupation.value === 'Farmer (Father)' && s.fields.annualIncome.status !== 'confirmed'
  }
  return { fields: ok, total: Object.keys(item.expect).length, critical: crit, correction, detail: misses.join(', ') }
}

it('scores transcripts', () => {
  const dir = resolve(ROOT, 'eval/results')
  const runs: Run[] = [
    { provider: 'parser-baseline', path: 'ground-truth text (no recognition)', items: corpus.map((c) => ({ id: c.id, transcript: c.text.replace(/\[\[slnc \d+\]\]\s*/g, '') })) },
  ]
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) runs.push(JSON.parse(readFileSync(resolve(dir, f), 'utf8')))

  const lines: string[] = ['# Speech evaluation summary', '', `Generated ${new Date().toISOString()} by eval/evaluate.eval.ts from ${runs.length - 1} recorded run(s).`, '']
  const overview: string[] = ['| Run | Path | Field accuracy | Critical numbers | Corrections | Recognition failures | Median latency |', '|---|---|---|---|---|---|---|']
  for (const run of runs) {
    let f = 0, ft = 0, co = 0, cn = 0, corrOk = 0, corrN = 0, fails = 0
    const lat: number[] = []
    const rows: string[] = []
    for (const item of corpus) {
      const r = run.items.find((x) => x.id === item.id)
      if (!r) continue
      const sc = score(item, r.transcript)
      f += sc.fields
      ft += sc.total
      co += sc.critical.ok
      cn += sc.critical.n
      if (sc.correction !== null) {
        corrN++
        if (sc.correction) corrOk++
      }
      if (!r.transcript) fails++
      if (typeof r.latencyMs === 'number') lat.push(r.latencyMs)
      rows.push(`| ${item.id} | ${(r.transcript ?? `— ${r.error ?? 'none'}`).replace(/\|/g, '/')} | ${sc.fields}/${sc.total} | ${sc.detail || '✓'} |`)
    }
    lat.sort((a, b) => a - b)
    const med = lat.length ? `${lat[Math.floor(lat.length / 2)]} ms` : 'n/a'
    const pct = (a: number, b: number) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : 'n/a')
    overview.push(`| ${run.provider} | ${run.path} | ${pct(f, ft)} | ${pct(co, cn)} | ${pct(corrOk, corrN)} | ${fails}/${run.items.length} | ${med} |`)
    lines.push(`## ${run.provider} — ${run.path}`, '', '| Item | Transcript | Fields | Misses |', '|---|---|---|---|', ...rows, '')
  }
  const out = ['# Speech evaluation summary', '', lines[2], '', ...overview, '', ...lines.slice(4)].join('\n')
  writeFileSync(resolve(dir, 'SUMMARY.md'), out)
  console.log(overview.join('\n'))
})
