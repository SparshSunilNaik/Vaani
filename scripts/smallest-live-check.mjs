#!/usr/bin/env node
/**
 * PAID, opt-in live check of Smallest.ai through Vaani's local Pages Functions.
 *
 *   npm run dev:full                                  # terminal 1 (wrangler, port 8788)
 *   node scripts/smallest-live-check.mjs --yes-spend  # terminal 2
 *
 * 1. Pulse on clean audio: each corpus utterance is synthesised with a macOS
 *    voice, converted to 16 kHz WAV and sent to /api/speech/stt.
 * 2. Lightning v3.1 Pro: a static question and a numeric read-back per
 *    language are synthesised via /api/speech/tts (latency, size), then sent
 *    back through Pulse as an intelligibility check (round trip).
 *
 * Every call's ESTIMATED cost (published prices) is printed and appended to
 * docs/USAGE-LEDGER.md. The run stops at MAX_USD (default $0.20).
 * Requires macOS `say` + ffmpeg. Reads only VAANI_ACCESS_TOKEN from .dev.vars.
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (!process.argv.includes('--yes-spend')) {
  console.error('This makes PAID Smallest.ai requests. Re-run with --yes-spend to confirm.')
  process.exit(2)
}
const BASE = process.env.BASE ?? 'http://localhost:8788'
const MAX_USD = Number(process.env.MAX_USD ?? 0.2)
const ONLY = process.env.CASES?.split(',')
const TOKEN = readFileSync('.dev.vars', 'utf8').match(/^VAANI_ACCESS_TOKEN=(.*)$/m)?.[1]?.trim()
if (!TOKEN) throw new Error('VAANI_ACCESS_TOKEN missing in .dev.vars')
const PRICE = { sttPerMin: 0.004, ttsPer10k: 0.195 }
const dir = join(tmpdir(), `vaani-live-${Date.now()}`)
mkdirSync(dir, { recursive: true })
mkdirSync('eval/results', { recursive: true })

let spent = 0
const ledger = []
function charge(kind, units, usd, result) {
  spent += usd
  ledger.push(`| ${new Date().toISOString().slice(0, 19)}Z | ${kind} | ${units} | ${usd.toFixed(5)} | ${result} |`)
}
function guard() {
  if (spent > MAX_USD) {
    console.error(`Budget cap reached (est. $${spent.toFixed(4)} > $${MAX_USD}). Stopping.`)
    finish()
    process.exit(3)
  }
}
function finish() {
  if (ledger.length) appendFileSync('docs/USAGE-LEDGER.md', ledger.join('\n') + '\n')
  console.log(`\nEstimated spend this run: $${spent.toFixed(5)} (${ledger.length} paid calls)`)
}

function toWav16k(input, out) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', input, '-ar', '16000', '-ac', '1', '-sample_fmt', 's16', out])
  return readFileSync(out)
}
function wavMs(buf) {
  return ((buf.length - 44) / 32000) * 1000
}

async function stt(wav, lang) {
  const t0 = performance.now()
  const res = await fetch(`${BASE}/api/speech/stt?lang=${lang}`, { method: 'POST', body: wav, headers: { 'content-type': 'audio/wav', 'x-vaani-access': TOKEN } })
  const ms = Math.round(performance.now() - t0)
  const body = await res.json().catch(() => ({}))
  const usd = (Math.ceil(wavMs(wav) / 1000) / 60) * PRICE.sttPerMin
  charge(`Pulse STT ${lang}`, `${(wavMs(wav) / 1000).toFixed(1)} s`, res.ok ? usd : 0, res.ok ? 'ok' : `HTTP ${res.status} ${body.error}`)
  return { ok: res.ok, text: body.text ?? null, error: res.ok ? null : body.error ?? `HTTP ${res.status}`, ms, mode: body.mode }
}

async function tts(text, lang) {
  const t0 = performance.now()
  const res = await fetch(`${BASE}/api/speech/tts`, { method: 'POST', body: JSON.stringify({ text, lang }), headers: { 'content-type': 'application/json', 'x-vaani-access': TOKEN } })
  const ms = Math.round(performance.now() - t0)
  const usd = ([...text].length / 10000) * PRICE.ttsPer10k
  if (!res.ok) {
    const b = await res.json().catch(() => ({}))
    charge(`Lightning TTS ${lang}`, `${[...text].length} chars`, 0, `HTTP ${res.status} ${b.error}`)
    return { ok: false, error: b.error, ms }
  }
  const buf = Buffer.from(await res.arrayBuffer())
  charge(`Lightning TTS ${lang}`, `${[...text].length} chars`, usd, 'ok')
  return { ok: true, buf, ms, type: res.headers.get('content-type') }
}

const corpus = JSON.parse(readFileSync('scripts/speech-corpus.json', 'utf8')).items.filter((c) => !ONLY || ONLY.includes(c.id))

// ---- 1. Pulse on clean audio ----
const pulse = { provider: 'smallest-pulse', path: 'clean file (macOS voice → 16 kHz WAV → /api/speech/stt)', items: [] }
if (process.env.SKIP_STT !== '1') {
  for (const c of corpus) {
    guard()
    const aiff = join(dir, `${c.id}.aiff`)
    execFileSync('say', ['-v', c.voice, '-o', aiff, c.text])
    const wav = toWav16k(aiff, join(dir, `${c.id}.wav`))
    const r = await stt(wav, c.lang)
    pulse.items.push({ id: c.id, transcript: r.text, latencyMs: r.ms, error: r.error, audioMs: Math.round(wavMs(wav)), mode: r.mode })
    console.log(`${c.id.padEnd(16)} ${String(r.ms).padStart(5)} ms  ${r.ok ? r.text : 'ERROR ' + r.error}`)
  }
  writeFileSync('eval/results/pulse-clean.json', JSON.stringify(pulse, null, 1))
}

// ---- 2. Lightning TTS + round trip ----
const TTS_CASES = [
  { lang: 'en', text: "What is your parent's occupation, and what is your annual family income?", key: ['occupation', 'income'] },
  { lang: 'en', text: "I've noted Annual family income: ₹80,000. Is that correct?", key: ['80,000|80000|eighty thousand', 'correct'] },
  { lang: 'hi', text: 'आपके माता-पिता क्या काम करते हैं, और आपके परिवार की सालाना आय कितनी है?', key: ['माता|पिता', 'आय'] },
  { lang: 'hi', text: 'मैंने लिखा है: वार्षिक पारिवारिक आय: ₹80,000। क्या यह सही है?', key: ['80,000|80000|अस्सी', 'सही'] },
  { lang: 'kn', text: 'ನಿಮ್ಮ ಪೋಷಕರ ಉದ್ಯೋಗ ಏನು, ಮತ್ತು ನಿಮ್ಮ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ಎಷ್ಟು?', key: ['ಉದ್ಯೋಗ', 'ಆದಾಯ'] },
  { lang: 'kn', text: 'ನಾನು ಹೀಗೆ ಬರೆದುಕೊಂಡಿದ್ದೇನೆ: ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ: ₹80,000. ಇದು ಸರಿಯೇ?', key: ['80,000|80000|ಎಂಬತ್ತು', 'ಸರಿ'] },
]
const ttsOut = []
if (process.env.SKIP_TTS !== '1') {
  for (const [i, c] of TTS_CASES.entries()) {
    guard()
    const r = await tts(c.text, c.lang)
    if (!r.ok) {
      ttsOut.push({ ...c, ok: false, error: r.error, latencyMs: r.ms })
      console.log(`TTS ${c.lang} ERROR ${r.error}`)
      continue
    }
    const mp3 = join(dir, `tts-${i}-${c.lang}.mp3`)
    writeFileSync(mp3, r.buf)
    const wav = toWav16k(mp3, join(dir, `tts-${i}.wav`))
    guard()
    const back = await stt(wav, c.lang)
    const heard = back.text ?? ''
    const keysOk = c.key.filter((k) => new RegExp(k, 'i').test(heard.replace(/₹/g, ''))).length
    ttsOut.push({ lang: c.lang, text: c.text, ok: true, latencyMs: r.ms, bytes: r.buf.length, contentType: r.type, audioMs: Math.round(wavMs(wav)), roundTrip: heard, keywords: `${keysOk}/${c.key.length}` })
    console.log(`TTS ${c.lang} ${String(r.ms).padStart(5)} ms ${(r.buf.length / 1024).toFixed(0)} KB → heard: ${heard} [${keysOk}/${c.key.length}]`)
  }
  writeFileSync('eval/results/tts-roundtrip.json.txt', JSON.stringify({ voices: 'see /api/speech/config', audioDir: dir, cases: ttsOut }, null, 1))
}
finish()
console.log(`Audio kept for listening in ${dir} (not committed)`)
