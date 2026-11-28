import { useState } from 'react'
import type { Settings } from './useSession'
import type { SpeechConfig } from '../speech/serverApi'
import { getAccessToken, setAccessToken } from '../speech/serverApi'
import { Icon, Notice } from './components'

/**
 * Voice consent for the single speech service (Smallest.ai). No provider
 * choices are shown to users; when the server has no speech configured the
 * panel explains that the form can be completed by typing.
 */
export function VoiceConsentPanel({
  settings,
  setSettings,
  config,
  simulated,
}: {
  settings: Settings
  setSettings: (p: Partial<Settings>) => void
  config: SpeechConfig | null
  simulated: boolean
}) {
  const [token, setToken] = useState(getAccessToken())
  const available = simulated || !!config?.stt.available

  if (!available) {
    return (
      <section aria-labelledby="voice-heading" className="card mt-6 p-5" data-testid="voice-panel" data-voice="unavailable">
        <h2 id="voice-heading" className="flex items-center gap-2 font-sans text-base font-bold">
          <span className="text-ink-3">{Icon.mic('size-5')}</span> Voice is not available here
        </h2>
        <p className="mt-2 text-[15px] text-ink-2">
          This copy of Vaani has no speech service configured, so the microphone is turned off. You can still complete and download the whole form by
          typing your answers. Vaani’s questions appear as text.
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="voice-heading" className="card mt-6 p-5" data-testid="voice-panel" data-voice="available">
      <h2 id="voice-heading" className="flex items-center gap-2 font-sans text-base font-bold">
        <span className="text-jade">{Icon.mic('size-5')}</span> Talk to Vaani
      </h2>
      <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl bg-paper-2/70 p-4">
        <input
          type="checkbox"
          className="mt-1 size-5 accent-[var(--color-jade)]"
          checked={settings.speechConsent}
          onChange={(e) => setSettings({ speechConsent: e.target.checked })}
          data-testid="speech-consent"
        />
        <span className="text-[15px]">
          <strong>Allow voice.</strong> When I tap the microphone, my recorded answer is sent through Vaani’s server to{' '}
          <strong>Smallest.ai</strong>, a third-party speech service, to be transcribed. Vaani’s spoken replies, which can repeat my answers, are created
          by Smallest.ai too. Vaani does not store the audio.
        </span>
      </label>
      {config?.requiresAccessToken && (
        <div className="mt-4">
          <label htmlFor="access-code" className="text-sm font-semibold">
            Access code
          </label>
          <input
            id="access-code"
            type="password"
            autoComplete="off"
            className="input mt-1"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onBlur={() => setAccessToken(token.trim())}
            placeholder="Provided by the Vaani team"
            data-testid="access-code"
          />
          <p className="mt-1 text-xs text-ink-3">Voice processing costs money per use, so this demo is limited to people with a code.</p>
        </div>
      )}
      {!settings.speechConsent && (
        <div className="mt-3">
          <Notice tone="info">Without this permission the microphone stays off. You can still type your answers.</Notice>
        </div>
      )}
    </section>
  )
}
