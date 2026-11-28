#!/usr/bin/env node
/**
 * Real microphone + real speech-recognition check (no simulated transcripts).
 *
 * Acoustic loopback: launches Google Chrome, presses Vaani's mic button, then
 * plays the utterance OUT LOUD through the Mac's speakers with a macOS voice
 * (`say -v Rishi|Lekha|Soumya`). Chrome hears it through the physical
 * microphone and transcribes it with its real SpeechRecognition service.
 * The script reports Chrome's transcript and what Vaani extracted.
 *
 * Requires: macOS, Google Chrome with microphone permission, speakers on,
 * network access, and a running Vaani server (default http://localhost:5173).
 *
 *   node scripts/real-speech-check.mjs [baseUrl]
 *   CASES=en-family,kn-mixed node scripts/real-speech-check.mjs
 */
import { chromium } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'

const BASE = process.argv[2] ?? 'http://localhost:5173'

const PREFIX = [
  ['My name is Ananya Rao', 'yes'],
  ['14 August 2006', 'yes'],
  ['Government First Grade College Dharwad', 'yes'],
  ['B.Com second year', 'yes'],
]
const FAMILY = [['My father is a farmer, income eighty thousand', 'yes']]

const CASES = [
  { id: 'en-name', lang: 'en', voice: 'Rishi', text: 'My name is Ananya Rao.', before: [] },
  { id: 'en-family', lang: 'en', voice: 'Rishi', text: 'My father is a farmer, and our annual family income is eighty thousand.', before: PREFIX },
  { id: 'en-correction', lang: 'en', voice: 'Rishi', text: 'Actually, change our annual income to ninety thousand.', before: [...PREFIX, ...FAMILY] },
  { id: 'en-phone', lang: 'en', voice: 'Rishi', text: 'My mobile number is 9 8 4 5 0, 1 2 3 4 5.', before: [...PREFIX, ...FAMILY, ['Dharwad', 'yes']] },
  { id: 'hi-family', lang: 'hi', voice: 'Lekha', text: 'मेरे पापा किसान हैं, और सालाना आय अस्सी हज़ार रुपये है।', before: PREFIX },
  { id: 'hi-mixed', lang: 'hi', voice: 'Lekha', text: 'मेरे पापा farmer हैं, annual income अस्सी हज़ार।', before: PREFIX },
  { id: 'kn-family', lang: 'kn', voice: 'Soumya', text: 'ನಮ್ಮ ತಂದೆ ರೈತರು, ವಾರ್ಷಿಕ ಆದಾಯ ಎಂಬತ್ತು ಸಾವಿರ ರೂಪಾಯಿ.', before: PREFIX },
  { id: 'kn-mixed', lang: 'kn', voice: 'Soumya', text: 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand.', before: PREFIX },
  { id: 'kn-name', lang: 'kn', voice: 'Soumya', text: 'ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್.', before: [] },
  // Realistic code-mixing: an Indian-English voice saying romanised Hinglish to the hi-IN recogniser,
  // and the Kannada voice pronouncing English loanwords as a Kannada speaker would.
  { id: 'hi-hinglish', lang: 'hi', voice: 'Rishi', text: 'Mere papa farmer hain, annual income assi hazaar.', before: PREFIX },
  { id: 'kn-loanwords', lang: 'kn', voice: 'Soumya', text: 'ನಮ್ಮ ತಂದೆ ಫಾರ್ಮರ್, ಇಯರ್ಲಿ ಇನ್‌ಕಮ್ ಎಂಬತ್ತು ಸಾವಿರ.', before: PREFIX },
  { id: 'kn-correction', lang: 'kn', voice: 'Soumya', text: 'ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ.', before: [...PREFIX, ...FAMILY] },
  { id: 'hi-correction', lang: 'hi', voice: 'Lekha', text: 'मेरी आय नब्बे हज़ार कर दो।', before: [...PREFIX, ...FAMILY] },
]

const only = process.env.CASES?.split(',')
const results = []
for (const c of CASES.filter((x) => !only || only.includes(x.id))) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--use-fake-ui-for-media-stream'],
  })
  const page = await browser.newPage()
  const errs = []
  page.on('pageerror', (e) => errs.push(String(e)))
  if (process.env.DEBUG) page.on('console', (m) => console.error('console', m.type(), m.text()))
  try {
    await page.goto(BASE)
    await page.evaluate(() => localStorage.clear())
    await page.goto(BASE)
    await page.getByTestId('start').click()
    await page.getByTestId(`lang-${c.lang}`).click()
    await page.getByTestId('lang-continue').click()
    await page.getByTestId('voice-consent').check()
    await page.getByTestId('begin').click()
    await page.getByTestId('tts-toggle').uncheck()
    for (const pair of c.before) {
      for (const t of pair) {
        await page.getByTestId('typed-input').fill(t)
        await page.getByTestId('typed-send').click()
      }
    }
    const mic = page.getByTestId('mic')
    await mic.click()
    await page.waitForFunction(() => document.querySelector('[data-testid=mic]')?.getAttribute('data-mic-state') === 'listening')
    await page.waitForTimeout(700)
    const trace = []
    const probe = setInterval(async () => {
      try {
        trace.push(await page.evaluate(() => `${document.querySelector('[data-testid=mic]')?.getAttribute('data-mic-state')}:${document.querySelector('[data-testid=partial]')?.textContent ?? ''}`))
      } catch {}
    }, 500)
    await new Promise((res) => spawn('say', ['-v', c.voice, c.text]).on('exit', res))
    setTimeout(() => clearInterval(probe), 4000)
    if (process.env.DEBUG) setTimeout(() => console.error(c.id, [...new Set(trace)].join(' → ')), 4100)
    await page.waitForFunction(() => document.querySelector('[data-testid=mic]')?.getAttribute('data-mic-state') !== 'listening', null, { timeout: 25000 })
    await page.waitForTimeout(500)
    const turns = await page.locator('[data-testid=transcript] li').allTextContents()
    const userTurn = [...turns].reverse().find((t) => t.includes('🎙'))
    const err = await page.getByTestId('mic-error').textContent().catch(() => null)
    const fields = await page.locator('[data-testid=paper-form] li').evaluateAll((els) =>
      els.map((e) => `${e.getAttribute('data-field')}=${e.querySelector('p+p')?.textContent}|${e.getAttribute('data-status')}`).filter((x) => !x.includes('=—')),
    )
    results.push({ id: c.id, spoken: c.text, recognised: userTurn?.replace(/^(You|आप|ನೀವು):\s*/, '').replace('🎙', '').trim() ?? null, error: err, vaani: await page.getByTestId('vaani-prompt').textContent(), fields, pageErrors: errs })
  } catch (e) {
    results.push({ id: c.id, spoken: c.text, failure: String(e).split('\n')[0] })
  } finally {
    await browser.close()
  }
  console.log(JSON.stringify(results[results.length - 1], null, 1))
}
