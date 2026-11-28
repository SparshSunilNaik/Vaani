#!/usr/bin/env node
/**
 * Real microphone + real recognition, through the Vaani UI (no injected transcripts).
 *
 * Acoustic loopback: launches Google Chrome, opens Vaani, reaches the right
 * question by typing earlier answers, presses the mic button, then plays the
 * corpus utterance OUT LOUD with a macOS voice. Vaani's capture hears it through
 * the physical microphone and sends it via /api/speech/stt to Smallest.ai Pulse
 * (PAID; needs --yes-spend). Browser-native speech was removed in v0.3; its
 * earlier results are kept in eval/results/acoustic-browser*.json for reference.
 *
 *   npm run dev:quota   # terminal 1 (atomic quota ledger on :8789)
 *   npm run dev:full    # terminal 2 (app + functions on :8788)
 *   node scripts/real-speech-check.mjs --yes-spend [baseUrl]
 *
 * Output: eval/results/acoustic-<provider>.json (score with `npm run eval`).
 * Latency = end of playback → transcript appears in the conversation.
 */
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:8788'
const PROVIDERS = ['pulse']
if (!process.argv.includes('--yes-spend')) {
  console.error('The pulse provider makes PAID requests. Re-run with --yes-spend.')
  process.exit(2)
}
const ONLY = process.env.CASES?.split(',')
// Access code: ACCESS_CODE_FILE (e.g. .local-secrets/production-access-code.txt for the live site) or the local .dev.vars.
const TOKEN = process.env.ACCESS_CODE_FILE
  ? readFileSync(process.env.ACCESS_CODE_FILE, 'utf8').trim()
  : readFileSync('.dev.vars', 'utf8').match(/^VAANI_ACCESS_TOKEN=(.*)$/m)?.[1]?.trim()
const OUT_DIR = BASE.includes('localhost') ? 'eval/results' : 'eval/smoke'
const corpus = JSON.parse(readFileSync('scripts/speech-corpus.json', 'utf8')).items.filter((c) => !ONLY || ONLY.includes(c.id))

const SETUP = {
  en: { yes: 'yes', family: 'My father is a farmer, income eighty thousand' },
  hi: { yes: 'हां', family: 'papa kisan hain, aay assi hazaar' },
  kn: { yes: 'ಹೌದು', family: 'ನಮ್ಮ ತಂದೆ ರೈತರು ಆದಾಯ ಎಂಬತ್ತು ಸಾವಿರ' },
}
function prefix(c) {
  const y = SETUP[c.lang].yes
  const pairs = {
    name: ['My name is Ananya Rao', y],
    dob: ['14 August 2006', y],
    college: ['Government First Grade College Dharwad', y],
    course: ['B.Com second year', y],
    family: [SETUP[c.lang].family, y],
    district: ['Dharwad', y],
  }
  const order = {
    'q-name': [],
    'q-dob': ['name'],
    'q-family': ['name', 'dob', 'college', 'course'],
    'q-district': ['name', 'dob', 'college', 'course', 'family'],
    'q-mobile': ['name', 'dob', 'college', 'course', 'family', 'district'],
  }[c.question]
  return order.flatMap((k) => pairs[k])
}

const results = Object.fromEntries(
  PROVIDERS.map((p) => [p, { provider: p === 'pulse' ? 'smallest-pulse' : 'browser-webspeech', path: 'acoustic (macOS voice → speakers → Mac mic → Chrome)', items: [] }]),
)
let pulseUsd = 0

for (const c of corpus) {
  for (const provider of PROVIDERS) {
    const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--use-fake-ui-for-media-stream'] })
    void provider
    const page = await browser.newPage()
    const rec = { id: c.id, transcript: null, latencyMs: null, error: null }
    try {
      await page.goto(BASE)
      await page.evaluate(() => localStorage.clear())
      await page.goto(BASE)
      await page.getByTestId('start').click()
      await page.getByTestId(`lang-${c.lang}`).click()
      await page.getByTestId('lang-continue').click()
      await page.getByTestId('speech-consent').check()
      await page.getByTestId('access-code').fill(TOKEN)
      await page.getByTestId('access-code').blur()
      await page.getByTestId('begin').click()
      await page.getByTestId('tts-toggle').uncheck()
      for (const t of prefix(c)) {
        if (await page.getByTestId('type-instead').isVisible()) await page.getByTestId('type-instead').click()
        await page.getByTestId('typed-input').fill(t)
        await page.getByTestId('typed-send').click()
      }
      const before = await page.locator('[data-testid=transcript] li').count()
      await page.getByTestId('mic').click()
      await page.waitForFunction(() => document.querySelector('[data-testid=mic]')?.getAttribute('data-mic-state') === 'listening')
      await page.waitForTimeout(800)
      await new Promise((res) => spawn('say', ['-v', c.voice, c.text]).on('exit', res))
      const tEnd = Date.now()
      await page
        .waitForFunction(
          (n) => {
            const items = document.querySelectorAll('[data-testid=transcript] li')
            const mic = document.querySelector('[data-testid=mic]')?.getAttribute('data-mic-state')
            return items.length > n || (mic === 'idle' && !!document.querySelector('[data-testid=mic-error]'))
          },
          before,
          { timeout: 20000 },
        )
        .catch(() => {})
      const turns = await page.locator('[data-testid=transcript] li').allTextContents()
      const user = turns.slice(before).find((t) => t.includes('🎙'))
      rec.latencyMs = user ? Date.now() - tEnd : null
      rec.transcript = user ? user.replace(/^(You|आप|ನೀವು):\s*/, '').replace('🎙', '').trim() : null
      rec.error = user ? null : ((await page.getByTestId('mic-error').textContent().catch(() => null)) ?? 'no result')
      if (provider === 'pulse') pulseUsd += (12 / 60) * 0.004 // ≤12 s captured per turn (upper bound)
    } catch (e) {
      rec.error = String(e).split('\n')[0]
    } finally {
      await browser.close()
    }
    results[provider].items.push(rec)
    console.log(`${provider.padEnd(8)} ${c.id.padEnd(16)} ${rec.transcript ?? 'ERR ' + rec.error}  ${rec.latencyMs ?? ''}`)
  }
}

mkdirSync(OUT_DIR, { recursive: true })
for (const p of PROVIDERS) writeFileSync(`${OUT_DIR}/acoustic-${p}-${BASE.includes('localhost') ? 'local' : 'production'}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(results[p], null, 1))
if (pulseUsd > 0) {
  const n = results.pulse.items.length
  appendFileSync(
    'docs/USAGE-LEDGER.md',
    `| ${new Date().toISOString().slice(0, 19)}Z | Pulse STT, acoustic comparison (${n} turns, ≤12 s each) | ≤${((n * 12) / 60).toFixed(1)} min | ${pulseUsd.toFixed(5)} (upper bound) | done |\n`,
  )
  console.log(`Estimated Pulse spend (upper bound): $${pulseUsd.toFixed(4)}`)
}
