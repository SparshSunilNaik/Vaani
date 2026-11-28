import { useState } from 'react'
import type { Settings } from './useSession'
import type { SpeechConfig } from '../speech/serverApi'
import { getAccessToken, setAccessToken } from '../speech/serverApi'
import { Notice } from './components'

const LABEL = {
  webspeech: 'Browser',
  simulated: 'Simulated',
  pulse: 'Smallest.ai Pulse',
  browser: 'Browser',
  lightning: 'Smallest.ai Lightning',
} as const

/** Small, unobtrusive indicator of the active speech providers. */
export function SpeechChip({ stt, tts }: { stt: keyof typeof LABEL; tts: keyof typeof LABEL }) {
  return (
    <span className="hidden items-center gap-1.5 rounded-full border border-line bg-card/70 px-3 py-1 text-xs text-ink-3 lg:inline-flex" data-testid="speech-chip" title="Active speech providers">
      <span aria-hidden>🎙</span>
      <span data-testid="chip-stt">{LABEL[stt]}</span>
      <span aria-hidden className="text-line-2">·</span>
      <span aria-hidden>🔊</span>
      <span data-testid="chip-tts">{LABEL[tts]}</span>
    </span>
  )
}

function Option({
  name,
  checked,
  disabled,
  onChange,
  title,
  detail,
  testid,
}: {
  name: string
  checked: boolean
  disabled?: boolean
  onChange: () => void
  title: string
  detail: string
  testid: string
}) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border p-3 ${checked ? 'border-jade bg-jade-50/60' : 'border-line'} ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input type="radio" name={name} className="mt-1 size-4 accent-[var(--color-jade)]" checked={checked} disabled={disabled} onChange={onChange} data-testid={testid} />
      <span>
        <span className="block text-[15px] font-semibold">{title}</span>
        <span className="block text-sm text-ink-3">{detail}</span>
      </span>
    </label>
  )
}

export function SpeechSettingsPanel({
  settings,
  setSettings,
  config,
}: {
  settings: Settings
  setSettings: (p: Partial<Settings>) => void
  config: SpeechConfig | null
}) {
  const [token, setToken] = useState(getAccessToken())
  const sttOk = !!config?.stt.available
  const ttsOk = !!config?.tts.available
  const premiumChosen = settings.sttProvider === 'pulse' || settings.ttsProvider === 'lightning'
  const unavailableReason = config === null ? 'Not available on this deployment (no speech server).' : 'Not enabled on this server.'

  return (
    <section aria-labelledby="speech-engine" className="card mt-6 p-5" data-testid="speech-settings">
      <h2 id="speech-engine" className="font-sans text-base font-bold">
        Speech engine
      </h2>
      <p className="mt-1 text-sm text-ink-3">Your answers are understood the same way with either engine. Only the speech-to-text and the voice change.</p>

      <fieldset className="mt-4">
        <legend className="eyebrow mb-2">Listening (speech-to-text)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <Option name="stt" testid="stt-browser" checked={settings.sttProvider === 'browser'} onChange={() => setSettings({ sttProvider: 'browser' })} title="Browser speech" detail="Free. Chrome sends audio to Google." />
          <Option
            name="stt"
            testid="stt-pulse"
            checked={settings.sttProvider === 'pulse'}
            disabled={!sttOk}
            onChange={() => setSettings({ sttProvider: 'pulse' })}
            title="Smallest.ai Pulse"
            detail={sttOk ? `Premium · ${config!.stt.model}. Audio goes via Vaani’s server to Smallest.ai.` : unavailableReason}
          />
        </div>
      </fieldset>

      <fieldset className="mt-4">
        <legend className="eyebrow mb-2">Vaani’s voice (text-to-speech)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <Option name="tts" testid="tts-browser" checked={settings.ttsProvider === 'browser'} onChange={() => setSettings({ ttsProvider: 'browser' })} title="Device voice" detail="Free. Uses voices installed on this device." />
          <Option
            name="tts"
            testid="tts-lightning"
            checked={settings.ttsProvider === 'lightning'}
            disabled={!ttsOk}
            onChange={() => setSettings({ ttsProvider: 'lightning' })}
            title="Smallest.ai Lightning"
            detail={ttsOk ? `Premium · ${config!.tts.model}. Vaani’s replies (which can include your answers) are sent to Smallest.ai.` : unavailableReason}
          />
        </div>
      </fieldset>

      {premiumChosen && (sttOk || ttsOk) && (
        <div className="mt-4 space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-paper-2/70 p-4">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-[var(--color-jade)]"
              checked={settings.premiumConsent}
              onChange={(e) => setSettings({ premiumConsent: e.target.checked })}
              data-testid="premium-consent"
            />
            <span className="text-[15px]">
              <strong>Allow Smallest.ai processing.</strong> My recorded answers and Vaani’s replies will be sent through Vaani’s server to Smallest.ai
              (a third-party speech service) to be transcribed or spoken. Vaani does not store the audio.
            </span>
          </label>
          {config?.requiresAccessToken && (
            <div>
              <label htmlFor="access-code" className="text-sm font-semibold">
                Access code for premium speech
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="access-code"
                  type="password"
                  autoComplete="off"
                  className="input"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  onBlur={() => setAccessToken(token.trim())}
                  placeholder="Provided by the Vaani team"
                  data-testid="access-code"
                />
              </div>
              <p className="mt-1 text-xs text-ink-3">Premium speech costs money per use, so it is limited to people with a code.</p>
            </div>
          )}
        </div>
      )}
      {settings.sttProvider === 'pulse' && !sttOk && (
        <div className="mt-3">
          <Notice tone="warn">Smallest.ai Pulse isn’t available here. Vaani will use browser speech only if you allow it below. Otherwise you can type.</Notice>
        </div>
      )}
    </section>
  )
}
