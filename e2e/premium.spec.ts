import { expect, test, type Page, type Route } from '@playwright/test'

/**
 * Premium (Smallest.ai) speech path in a real browser with Vaani's server API
 * mocked at the network layer (no credentials, no credits). Chromium's fake
 * microphone supplies audio, so capture → WAV → upload → interpretation all run.
 */
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

const CONFIG = {
  stt: { available: true, provider: 'smallest.ai', model: 'Pulse (pulse)' },
  tts: { available: true, provider: 'smallest.ai', model: 'Lightning v3.1 Pro (lightning_v3.1_pro)', voices: { en: 'meher', hi: 'meher', kn: 'deepashri' } },
  requiresAccessToken: true,
  limits: { maxAudioMs: 30000, maxTextChars: 400 },
}

async function mockServer(page: Page, stt: (r: Route) => Promise<void>, ttsStatus = 200) {
  const seen = { stt: [] as { lang: string | null; type: string | null; token: string | null; riff: string }[], tts: [] as unknown[] }
  await page.route('**/api/speech/config', (r) => r.fulfill({ json: CONFIG }))
  await page.route('**/api/speech/stt*', async (r) => {
    const body = r.request().postDataBuffer()
    seen.stt.push({
      lang: new URL(r.request().url()).searchParams.get('lang'),
      type: r.request().headers()['content-type'],
      token: r.request().headers()['x-vaani-access'],
      riff: body ? body.subarray(0, 4).toString() : '',
    })
    await stt(r)
  })
  await page.route('**/api/speech/tts', async (r) => {
    seen.tts.push(r.request().postDataJSON())
    await r.fulfill(ttsStatus === 200 ? { status: 200, contentType: 'audio/mpeg', body: Buffer.alloc(2000) } : { status: ttsStatus, json: { error: 'upstream_error' } })
  })
  return seen
}

async function startPremium(page: Page) {
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await page.getByTestId('stt-pulse').check()
  await page.getByTestId('tts-lightning').check()
  // Without the separate third-party consent, the mic stays off.
  await page.getByTestId('begin').click()
  await expect(page.getByTestId('mic')).toBeDisabled()
  await page.getByTestId('back-from-conversation').click()
  await page.getByTestId('premium-consent').check()
  await page.getByTestId('access-code').fill('demo-access-code')
  await page.getByTestId('access-code').blur()
  await page.getByTestId('begin').click()
}

async function recordAndStop(page: Page) {
  const mic = page.getByTestId('mic')
  await expect(mic).toBeEnabled()
  await mic.click()
  await expect(mic).toHaveAttribute('data-mic-state', 'listening')
  await page.waitForTimeout(1200)
  await mic.click() // user taps stop → what was said is sent
}

test('premium speech: consent-gated, uploads 16 kHz WAV with access code, fills the form', async ({ page }) => {
  const seen = await mockServer(page, (r) => r.fulfill({ json: { text: 'My name is Ananya Rao', language: 'en', provider: 'smallest.ai/pulse', mode: 'batch' } }))
  await startPremium(page)
  await expect(page.getByTestId('chip-stt')).toHaveText('Smallest.ai Pulse')
  await expect(page.getByTestId('chip-tts')).toHaveText('Smallest.ai Lightning')
  await recordAndStop(page)
  await expect(page.getByTestId('vaani-prompt')).toContainText('Ananya Rao')
  expect(seen.stt).toHaveLength(1)
  expect(seen.stt[0]).toEqual({ lang: 'en', type: 'audio/wav', token: 'demo-access-code', riff: 'RIFF' })
  // Vaani's replies were requested from Lightning (server chooses voice/model).
  expect(seen.tts.length).toBeGreaterThan(0)
  expect(Object.keys(seen.tts[0] as object).sort()).toEqual(['lang', 'text'])
})

test('premium failure keeps answers, explains, and does not silently switch services', async ({ page }) => {
  const seen = await mockServer(page, (r) => r.fulfill({ status: 429, json: { error: 'quota_exceeded', scope: 'daily' } }), 502)
  await startPremium(page)
  await page.getByTestId('typed-input').fill('My name is Ananya Rao')
  await page.getByTestId('typed-send').click()
  await page.getByTestId('quick-yes').click()
  await recordAndStop(page)
  await expect(page.getByTestId('mic-error')).toContainText('allowance for today has been used up')
  // State intact: the confirmed name survives the failure.
  await expect(page.getByTestId('paper-form').locator('[data-field="fullName"]')).toHaveAttribute('data-status', 'confirmed')
  // Still on Pulse: no automatic hand-off to the browser (Google) recogniser.
  await expect(page.getByTestId('chip-stt')).toHaveText('Smallest.ai Pulse')
  expect(seen.stt).toHaveLength(1)
  // TTS failure fell back to the device voice for that reply, and said so.
  await expect(page.getByText('Premium voice unavailable for this reply')).toBeVisible()
})

test('without a speech server (static hosting), premium options are disabled and browser speech is the default', async ({ page }) => {
  await page.route('**/api/speech/config', (r) => r.fulfill({ status: 404, body: 'Not found' }))
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-continue').click()
  await expect(page.getByTestId('stt-pulse')).toBeDisabled()
  await expect(page.getByTestId('tts-lightning')).toBeDisabled()
  await expect(page.getByTestId('stt-browser')).toBeChecked()
})
