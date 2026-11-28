import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

/**
 * Primary journey, driven through the real UI. Speech input is injected with
 * the clearly-labelled simulated recognizer (?simulate=1); everything else —
 * interpretation, state machine, review, PDF — is the production code path.
 * This does NOT prove the physical microphone works; see docs/TESTING.md.
 */

const errors: string[] = []

async function speak(page: Page, text: string) {
  const mic = page.getByTestId('mic').first()
  await expect(mic).toBeEnabled()
  // idle, or speaking (tap interrupts Vaani — headless Chromium voices may never finish)
  await expect(mic).toHaveAttribute('data-mic-state', /idle|speaking/)
  await mic.click()
  await expect(mic).toHaveAttribute('data-mic-state', 'listening')
  await page.evaluate((t) => window.__vaaniSim!.say(t), text)
  await expect(mic).not.toHaveAttribute('data-mic-state', 'listening')
}

/** Typing is tucked behind "Type instead" while voice works; it is shown directly otherwise. */
async function typeAnswer(page: Page, text: string) {
  const toggle = page.getByTestId('type-instead')
  if (await toggle.isVisible()) await toggle.click()
  await page.getByTestId('typed-input').fill(text)
  await page.getByTestId('typed-send').click()
}

async function prompt(page: Page) {
  return (await page.getByTestId('vaani-prompt').first().textContent()) ?? ''
}

test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
})

test.afterEach(() => {
  expect(errors, `console/page errors: ${errors.join('\n')}`).toEqual([])
})

async function startInterview(page: Page, lang: 'en' | 'hi' | 'kn' = 'en') {
  await page.goto('/?simulate=1')
  await page.getByTestId('start').click()
  await page.getByTestId(`lang-${lang}`).click()
  await page.getByTestId('lang-continue').click()
  await page.getByTestId('speech-consent').check()
  await page.getByTestId('begin').click()
  await expect(page.getByText('Simulated speech input (automated test mode)')).toBeVisible()
}

test('complete scholarship application by voice, correct an answer, and download the PDF', async ({ page }) => {
  await startInterview(page)
  expect(await prompt(page)).toContain('full name')

  await speak(page, 'My name is Ananya Rao')
  expect(await prompt(page)).toContain('Ananya Rao')
  await speak(page, 'yes')
  await speak(page, '14 August 2006')
  await speak(page, 'yes')
  await speak(page, 'I study at Government First Grade College Dharwad')
  await speak(page, 'yes')
  await speak(page, 'B.Com second year')
  await speak(page, 'yes')

  await speak(page, 'My father is a farmer, and our annual family income is eighty thousand.')
  const paper = page.getByTestId('paper-form')
  await expect(paper.locator('[data-field="annualIncome"]')).toContainText('₹80,000')
  await expect(paper.locator('[data-field="annualIncome"]')).toHaveAttribute('data-status', 'provisional')
  await expect(paper.locator('[data-field="guardianOccupation"]')).toContainText('Farmer (Father)')
  // Answer with the on-screen "Yes" button for variety (keyboard/touch path).
  await page.getByTestId('quick-yes').click()
  await expect(paper.locator('[data-field="annualIncome"]')).toHaveAttribute('data-status', 'confirmed')

  // Spoken correction of an already-confirmed value.
  await speak(page, 'Actually, change our annual income to ninety thousand.')
  await expect(paper.locator('[data-field="annualIncome"]')).toContainText('₹90,000')
  await expect(paper.locator('[data-field="annualIncome"]')).toHaveAttribute('data-status', 'provisional')
  await expect(paper.locator('[data-field="guardianOccupation"]')).toHaveAttribute('data-status', 'confirmed')
  expect(await prompt(page)).toContain('replacing ₹80,000')
  await speak(page, 'yes')

  await speak(page, 'Dharwad')
  await speak(page, 'yes')
  // Ambiguity: nine digits → clarification instead of a guess.
  await speak(page, 'nine eight four five zero one two three four')
  expect(await prompt(page)).toContain('9 digits')
  await speak(page, '98450 12345')
  await speak(page, 'yes')
  await speak(page, 'skip')
  await speak(page, 'I agree')
  await speak(page, 'yes')

  // Review
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'review')
  await expect(page.getByTestId('value-annualIncome')).toContainText('₹90,000')
  await expect(page.getByTestId('readiness')).toContainText('All values are confirmed')
  await page.getByTestId('to-confirmation').click()

  // Final confirmation gate
  await expect(page.getByTestId('generate')).toBeDisabled()
  await page.getByTestId('final-consent').check()
  await page.getByTestId('generate').click()

  await expect(page.locator('main')).toHaveAttribute('data-stage', 'export')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()])
  const path = await download.path()
  const bytes = readFileSync(path!)
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(bytes.length).toBeGreaterThan(10_000)
  await page.screenshot({ path: `test-results/complete-${test.info().project.name}.png`, fullPage: true })
})

test('review screen requires individual confirmation of critical fields and accepts typed edits', async ({ page }) => {
  await startInterview(page)
  for (const [a, b] of [
    ['My name is Ananya Rao', 'yes'],
    ['14 August 2006', 'yes'],
    ['Government First Grade College', 'yes'],
    ['BCA first year', 'yes'],
    ['mother is a teacher income one lakh twenty thousand', 'yes'],
    ['Mysuru', 'yes'],
    ['9845012345', 'yes'],
  ]) {
    await speak(page, a)
    await speak(page, b)
  }
  await speak(page, 'skip')
  await speak(page, 'I agree')
  await speak(page, 'yes')
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'review')

  // Typed edit of a critical field makes it provisional again and blocks continuing.
  await page.getByTestId('edit-mobile').click()
  await page.getByTestId('edit-input-mobile').fill('98765 43210')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('li[data-field="mobile"]')).toHaveAttribute('data-status', 'provisional')
  await expect(page.getByTestId('to-confirmation')).toBeDisabled()
  await page.getByTestId('confirm-mobile').click()
  await expect(page.getByTestId('to-confirmation')).toBeEnabled()
})

test('code-mixed Kannada answer is understood', async ({ page }) => {
  await startInterview(page, 'kn')
  for (const [a, b] of [
    ['ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್', 'ಹೌದು'],
    ['14 ಆಗಸ್ಟ್ 2006', 'ಹೌದು'],
    ['ಸರ್ಕಾರಿ ಪ್ರಥಮ ದರ್ಜೆ ಕಾಲೇಜು ಧಾರವಾಡ', 'ಹೌದು'],
    ['ಬಿಕಾಂ ಎರಡನೇ ವರ್ಷ', 'ಹೌದು'],
  ]) {
    await speak(page, a)
    await speak(page, b)
  }
  await speak(page, 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand')
  const paper = page.getByTestId('paper-form')
  await expect(paper.locator('[data-field="annualIncome"]')).toContainText('₹80,000')
  await expect(paper.locator('[data-field="guardianOccupation"]')).toContainText('ರೈತ')
  expect(await prompt(page)).toContain('ಸರಿಯೇ')
})

test('progress survives a reload', async ({ page }) => {
  await startInterview(page)
  await speak(page, 'My name is Ananya Rao')
  await speak(page, 'yes')
  await page.reload()
  await expect(page.getByTestId('paper-form').locator('[data-field="fullName"]')).toHaveAttribute('data-status', 'confirmed')
  expect(await prompt(page)).toContain('date of birth')
})

test('microphone permission denial shows guidance and typing still works', async ({ page }) => {
  await startInterview(page)
  await page.getByTestId('mic').click()
  await page.evaluate(() => window.__vaaniSim!.fail('permission_denied'))
  await expect(page.getByTestId('mic-error')).toContainText('Microphone access was blocked')
  await typeAnswer(page, 'My name is Ananya Rao')
  expect(await prompt(page)).toContain('Ananya Rao')
})

test('credential-free: no speech server → voice clearly unavailable, whole form completed by typing, PDF downloaded', async ({ page }) => {
  // No ?simulate and no Functions behind vite preview: /api/speech/config is unavailable.
  await page.goto('/')
  await page.getByTestId('start').click()
  await expect(page.getByTestId('lang-voice-en')).toContainText('Voice not set up here')
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await expect(page.getByTestId('voice-panel')).toHaveAttribute('data-voice', 'unavailable')
  await expect(page.getByTestId('speech-consent')).toHaveCount(0)
  await page.getByTestId('begin').click()
  await expect(page.getByTestId('voice-unavailable')).toBeVisible()
  await expect(page.getByTestId('mic')).toHaveCount(0) // no broken mic button
  for (const t of [
    'My name is Ananya Rao', 'yes', '14 August 2006', 'yes', 'Government First Grade College Dharwad', 'yes', 'B.Com second year', 'yes',
    'My father is a farmer, and our annual family income is eighty thousand', 'yes',
    'Actually, change our annual income to ninety thousand', 'yes',
    'Dharwad', 'yes', '98450 12345', 'yes', 'skip', 'I agree', 'yes',
  ]) await typeAnswer(page, t)
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'review')
  await expect(page.getByTestId('value-annualIncome')).toContainText('₹90,000')
  await expect(page.getByTestId('value-guardianOccupation')).toContainText('Farmer (Father)')
  await page.getByTestId('to-confirmation').click()
  await page.getByTestId('final-consent').check()
  await page.getByTestId('generate').click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()])
  expect(readFileSync((await download.path())!).subarray(0, 5).toString()).toBe('%PDF-')
})

test('uploading an unsupported document is rejected honestly; the blank template is recognised', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-continue').click()
  await page.getByTestId('upload-input').setInputFiles({ name: 'random.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 not really') })
  await expect(page.getByTestId('upload-result')).toContainText('not one of Vaani')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download blank sample' }).click()])
  await page.getByTestId('upload-input').setInputFiles((await download.path())!)
  await expect(page.getByTestId('upload-result')).toContainText('Recognised')
})

test('navigation cannot bypass confirmation; PDF only after final approval', async ({ page }) => {
  await startInterview(page)
  await speak(page, 'My name is Ananya Rao')
  await page.getByTestId('go-review').click() // jump to review early
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'review')
  await expect(page.getByTestId('readiness')).toContainText('Still missing')
  await expect(page.getByTestId('to-confirmation')).toBeDisabled()
  await expect(page.getByTestId('generate')).toHaveCount(0)
})

test('Clear session removes saved answers, settings and access code', async ({ page }) => {
  await startInterview(page)
  await speak(page, 'My name is Ananya Rao')
  await speak(page, 'yes')
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('vaani.')).length)).toBeGreaterThan(0)
  page.once('dialog', (d) => d.accept())
  await page.getByTestId('clear-session').click()
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'start')
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('vaani.')))).toEqual([])
  await page.reload()
  await expect(page.getByTestId('resume')).toHaveCount(0)
})

test('hostel form (second template) completes without credentials and downloads a PDF', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('start').click()
  await page.getByTestId('lang-en').click()
  await page.getByTestId('lang-continue').click()
  await page.getByTestId('form-hostel-request').click()
  await page.getByTestId('begin').click()
  for (const t of [
    'Ananya Rao', 'yes', 'KLE Technological University', 'yes',
    'My home is in Belgaum district, about 120 kilometres away', 'yes',
    'nine eight four five zero one two three four five', 'yes',
    'pure veg please', 'yes', 'I agree', 'yes',
  ]) await typeAnswer(page, t)
  await expect(page.locator('main')).toHaveAttribute('data-stage', 'review')
  await expect(page.getByTestId('value-homeDistrict')).toContainText('Belagavi')
  await page.getByTestId('to-confirmation').click()
  await page.getByTestId('final-consent').check()
  await page.getByTestId('generate').click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download').click()])
  expect(download.suggestedFilename()).toMatch(/^hostel-request-/)
  expect(readFileSync((await download.path())!).subarray(0, 5).toString()).toBe('%PDF-')
})
