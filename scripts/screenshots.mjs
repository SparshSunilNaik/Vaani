#!/usr/bin/env node
/**
 * Capture documentation screenshots of every stage (desktop + mobile) and save
 * a generated PDF. Answers are TYPED (no simulated speech), so no test banner,
 * and no paid speech calls are made.
 *   node scripts/screenshots.mjs [baseUrl] [outDir]
 */
import { chromium, devices } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.argv[2] ?? 'http://localhost:8788'
const OUT = process.argv[3] ?? 'docs/screenshots'
// Answers are typed (no recordings). Vaani's spoken replies are intercepted and
// served as a short local silent MP3, so taking screenshots costs nothing.
const SILENT = join(tmpdir(), 'vaani-silent.mp3')
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', '0.4', '-q:a', '9', SILENT])
const TOKEN = (() => {
  try {
    if (process.env.ACCESS_CODE_FILE) return readFileSync(process.env.ACCESS_CODE_FILE, 'utf8').trim()
    return readFileSync('.dev.vars', 'utf8').match(/^VAANI_ACCESS_TOKEN=(.*)$/m)?.[1]?.trim() ?? ''
  } catch {
    return ''
  }
})()
mkdirSync(OUT, { recursive: true })

async function run(name, ctxOpts, lang, nameAnswer) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true })
  const page = await ctx.newPage()
  await page.route('**/api/speech/tts', (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', body: readFileSync(SILENT) }))
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = (s) => page.screenshot({ path: `${OUT}/${s}-${name}.png`, fullPage: s !== 'conversation' })
  const type = async (t) => {
    if (await page.getByTestId('type-instead').isVisible().catch(() => false)) await page.getByTestId('type-instead').click()
    await page.getByTestId('typed-input').fill(t)
    await page.getByTestId('typed-send').click()
  }
  await page.goto(BASE)
  await page.evaluate(() => localStorage.clear())
  await page.goto(BASE)
  await page.waitForTimeout(400)
  await shot('home')
  await page.getByTestId('start').click()
  await page.getByTestId(`lang-${lang}`).click()
  await page.waitForTimeout(300)
  await shot('language')
  await page.getByTestId('lang-continue').click()
  await page.getByTestId('voice-panel').waitFor()
  if (await page.getByTestId('speech-consent').count()) {
    await page.getByTestId('speech-consent').check()
    if (await page.getByTestId('access-code').count()) await page.getByTestId('access-code').fill(TOKEN)
  }
  await shot('document')
  await page.getByTestId('begin').click()
  const yes = lang === 'kn' ? 'ಹೌದು' : 'yes'
  for (const [a, b] of [
    [nameAnswer, yes],
    ['14 August 2006', yes],
    ['Government First Grade College, Dharwad', yes],
    ['B.Com second year', yes],
  ]) {
    await type(a)
    await type(b)
  }
  await type(lang === 'kn' ? 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand' : 'My father is a farmer, and our annual family income is eighty thousand.')
  await page.waitForTimeout(300)
  await shot('conversation')
  await type(yes)
  await type(lang === 'kn' ? 'ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ' : 'Actually, change our annual income to ninety thousand')
  await page.waitForTimeout(200)
  await shot('correction')
  await type(yes)
  for (const t of ['Dharwad', yes, '98450 12345', yes, 'skip', 'I agree', yes]) await type(t)
  await page.waitForTimeout(300)
  await shot('review')
  await page.getByTestId('to-confirmation').click()
  await page.getByTestId('final-consent').check()
  await shot('confirmation')
  await page.getByTestId('generate').click()
  await page.getByTestId('download').waitFor()
  await page.waitForTimeout(400)
  await shot('complete')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()])
  await dl.saveAs(`${OUT}/sample-output-${name}.pdf`)
  await browser.close()
  writeFileSync(`${OUT}/.errors-${name}.txt`, errors.join('\n'))
  console.log(name, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'no console errors')
}

await run('desktop', { viewport: { width: 1440, height: 900 } }, 'en', 'My name is Ananya Rao')
await run('mobile', { ...devices['Pixel 7'] }, 'en', 'My name is Ananya Rao')
await run('kannada', { viewport: { width: 1440, height: 900 } }, 'kn', 'ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್')
