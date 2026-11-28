#!/usr/bin/env node
/**
 * Capture documentation screenshots of every stage (desktop + mobile) and save
 * a generated PDF. Answers are TYPED (no simulated speech), so no test banner.
 *   node scripts/screenshots.mjs [baseUrl] [outDir]
 */
import { chromium, devices } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

const BASE = process.argv[2] ?? 'http://localhost:5173'
const OUT = process.argv[3] ?? 'docs/screenshots'
mkdirSync(OUT, { recursive: true })

async function run(name, ctxOpts, lang, nameAnswer) {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...ctxOpts, acceptDownloads: true })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const shot = (s) => page.screenshot({ path: `${OUT}/${s}-${name}.png`, fullPage: s !== 'conversation' })
  const type = async (t) => {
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
  await page.getByTestId('voice-consent').check()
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
