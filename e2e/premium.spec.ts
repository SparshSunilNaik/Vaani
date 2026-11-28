import { expect, test, type Page, type Route } from '@playwright/test'
import { encodeWav } from '../src/speech/audio'

/**
 * Smallest.ai voice path in a real browser with Vaani's speech API mocked at
 * the network layer (no credentials, no credits). Chromium's fake microphone
 * supplies audio, so capture → WAV → upload → interpretation all run for real.
 */
test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] } })

const CONFIG = {
  stt: { available: true, provider: 'smallest.ai', model: 'Pulse (pulse)' },
  tts: { available: true, provider: 'smallest.ai', model: 'Lightning v3.1 Pro (lightning_v3.1_pro)', voices: { en: 'meher', hi: 'meher', kn: 'deepashri' } },
  requiresAccessToken: true,
  limits: { maxAudioMs: 30000, maxTextChars: 400 },
}

type Handler = (r: Route) => Promise<void>
const ok = (text: string): Handler => (r) => r.fulfill({ json: { text, language: 'en', provider: 'smallest.ai/pulse', mode: 'batch' } })
const err = (status: number, error: string): Handler => (r) => r.fulfill({ status, json: { error } })
// A real, decodable (silent, 0.2 s) audio clip so playback genuinely succeeds.
const SILENCE = Buffer.from(encodeWav(new Float32Array(3200)))
const audio: Handler = (r) => r.fulfill({ status: 200, contentType: 'audio/wav', body: SILENCE })

/** Queue-based mock: each call consumes the next handler (the last one repeats). */
async function mockServer(page: Page, stt: Handler[], tts: Handler[] = [audio]) {
  const seen = { stt: [] as { lang: string | null; type: string | null; token: string | null; riff: string }[], tts: [] as Record<string, unknown>[] }
  await page.route('**/api/speech/config', (r) => r.fulfill({ json: CONFIG }))
  await page.route('**/api/speech/stt*', async (r) => {
    const body = r.request().postDataBuffer()
    seen.stt.push({
      lang: new URL(r.request().url()).searchParams.get('lang'),
      type: r.request().headers()['content-type'],
      token: r.request().headers()['x-vaani-access'],
      riff: body ? body.subarray(0, 4).toString() : '',
    })
    await stt[Math.min(seen.stt.length - 1, stt.length - 1)](r)
  })
  await page.route('**/api/speech/tts', async (r) => {
    seen.tts.push(r.request().postDataJSON())
    await tts[Math.min(seen.tts.length - 1, tts.length - 1)](r)
  })
  return seen
}

async function toFormStep(page: Page) {
  await page.goto('/')
  await page.getByTestId('start').click()
  await expect(page.getByTestId('lang-voice-en')).toContainText('voice Meher')
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await expect(page.getByTestId('voice-panel')).toHaveAttribute('data-voice', 'available')
}

async function consentAndBegin(page: Page, code = 'demo-access-code') {
  await page.getByTestId('speech-consent').check()
  await page.getByTestId('access-code').fill(code)
  await page.getByTestId('access-code').blur()
  await page.getByTestId('begin').click()
}

async function recordAndStop(page: Page) {
  const mic = page.getByTestId('mic')
  await expect(mic).toBeEnabled()
  await mic.click()
  await expect(mic).toHaveAttribute('data-mic-state', 'listening')
  await page.waitForTimeout(1000)
  await mic.click() // user taps to stop → what was said is sent
}

async function typeAnswer(page: Page, text: string) {
  const toggle = page.getByTestId('type-instead')
  if (await toggle.isVisible()) await toggle.click()
  await page.getByTestId('typed-input').fill(text)
  await page.getByTestId('typed-send').click()
}

test('no provider choices are shown; without consent the mic stays off and nothing is sent', async ({ page }) => {
  const seen = await mockServer(page, [ok('x')])
  await toFormStep(page)
  await expect(page.getByTestId('stt-browser')).toHaveCount(0)
  await expect(page.getByTestId('stt-pulse')).toHaveCount(0)
  await page.getByTestId('begin').click()
  await expect(page.getByTestId('mic')).toHaveCount(0)
  await expect(page.getByText('voice wasn’t allowed on the form step')).toBeVisible()
  expect(seen.stt).toHaveLength(0)
  expect(seen.tts).toHaveLength(0) // no reply text sent to the speech service without consent
})

test('voice: uploads 16 kHz WAV with the access code, fills the form, replies via Lightning', async ({ page }) => {
  const seen = await mockServer(page, [ok('My name is Ananya Rao')])
  await toFormStep(page)
  await consentAndBegin(page)
  await expect(page.getByTestId('typed-input')).toHaveCount(0) // typing is available but tucked away
  await expect(page.getByTestId('type-instead')).toBeVisible()
  await recordAndStop(page)
  await expect(page.getByTestId('vaani-prompt')).toContainText('Ananya Rao')
  expect(seen.stt).toEqual([{ lang: 'en', type: 'audio/wav', token: 'demo-access-code', riff: 'RIFF' }])
  expect(seen.tts.length).toBeGreaterThan(0)
  expect(Object.keys(seen.tts[0]).sort()).toEqual(['lang', 'text'])
})

test('STT failure keeps progress, offers retry, and retry succeeds', async ({ page }) => {
  const seen = await mockServer(page, [err(504, 'upstream_timeout'), ok('My name is Ananya Rao')])
  await toFormStep(page)
  await consentAndBegin(page)
  await recordAndStop(page)
  await expect(page.getByTestId('mic-error')).toContainText('took too long')
  await expect(page.getByTestId('typed-input')).toBeVisible() // typing becomes prominent after a failure
  await page.getByTestId('mic-retry').click()
  await expect(page.getByTestId('mic')).toHaveAttribute('data-mic-state', 'listening')
  await page.waitForTimeout(1000)
  await page.getByTestId('mic').click()
  await expect(page.getByTestId('vaani-prompt')).toContainText('Ananya Rao')
  expect(seen.stt).toHaveLength(2)
})

test('quota exhaustion and invalid access code are explained; answers are preserved', async ({ page }) => {
  await mockServer(page, [err(429, 'quota_exceeded'), err(401, 'access_denied')])
  await toFormStep(page)
  await consentAndBegin(page, 'wrong-code')
  await typeAnswer(page, 'My name is Ananya Rao')
  await page.getByTestId('quick-yes').click()
  await recordAndStop(page)
  await expect(page.getByTestId('mic-error')).toContainText('voice allowance for this demo has been used up')
  await expect(page.getByTestId('mic-retry')).toHaveCount(0) // not retryable
  await expect(page.getByTestId('paper-form').locator('[data-field="fullName"]')).toHaveAttribute('data-status', 'confirmed')
  await recordAndStop(page)
  await expect(page.getByTestId('mic-error')).toContainText('needs a valid access code')
  await expect(page.getByTestId('paper-form').locator('[data-field="fullName"]')).toHaveAttribute('data-status', 'confirmed')
})

test('TTS failure shows the reply as text with a retry, and retry plays it', async ({ page }) => {
  const seen = await mockServer(page, [ok('x')], [err(502, 'upstream_error'), audio])
  await toFormStep(page)
  await consentAndBegin(page)
  await expect(page.getByTestId('tts-error')).toBeVisible()
  await expect(page.getByTestId('vaani-prompt')).toContainText('full name') // the intended reply is on screen
  await page.getByTestId('tts-retry').click()
  await expect(page.getByTestId('tts-error')).toHaveCount(0)
  expect(seen.tts.length).toBeGreaterThanOrEqual(2)
})

test('tapping the mic while Vaani speaks stops playback before recording (no self-capture)', async ({ page }) => {
  // Hold the TTS response so Vaani stays in the "speaking" state.
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await mockServer(page, [ok('My name is Ananya Rao')], [async (r) => {
    await held
    await audio(r)
  }])
  await toFormStep(page)
  await consentAndBegin(page)
  const mic = page.getByTestId('mic')
  await expect(mic).toHaveAttribute('data-mic-state', 'speaking')
  await mic.click()
  await expect(mic).toHaveAttribute('data-mic-state', 'listening')
  release()
  await page.waitForTimeout(800)
  await expect(mic).toHaveAttribute('data-mic-state', 'listening') // late audio did not take over
  await mic.click()
  await expect(page.getByTestId('vaani-prompt')).toContainText('Ananya Rao')
})

test('a tab opened while voice was off picks up voice when the user reaches the Form step', async ({ page }) => {
  let calls = 0
  await page.route('**/api/speech/config', (r) => {
    calls++
    return calls === 1
      ? r.fulfill({ json: { ...CONFIG, stt: { ...CONFIG.stt, available: false }, tts: { ...CONFIG.tts, available: false, voices: {} } } })
      : r.fulfill({ json: CONFIG })
  })
  await page.route('**/api/speech/tts', audio)
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await expect(page.getByTestId('voice-panel')).toHaveAttribute('data-voice', 'available')
  await consentAndBegin(page)
  await expect(page.getByTestId('mic')).toBeVisible()
  await expect(page.getByTestId('tts-toggle')).toBeVisible()
})

test('open voice access: no access-code field; voice works after consent alone', async ({ page }) => {
  await page.route('**/api/speech/config', (r) => r.fulfill({ json: { ...CONFIG, requiresAccessToken: false } }))
  let sttCalls = 0
  await page.route('**/api/speech/stt*', (r) => {
    sttCalls++
    return ok('My name is Ananya Rao')(r)
  })
  await page.route('**/api/speech/tts', audio)
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await expect(page.getByTestId('access-code')).toHaveCount(0)
  await page.getByTestId('speech-consent').check()
  await page.getByTestId('begin').click()
  await recordAndStop(page)
  await expect(page.getByTestId('vaani-prompt')).toContainText('Ananya Rao')
  expect(sttCalls).toBe(1)
})
