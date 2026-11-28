import { useEffect, useReducer } from 'react'
import { newSession, reduce, type Event, type Session } from '../domain/session'
import { FORMS } from '../domain/forms'

/** Progress is preserved only in this browser's localStorage. No audio is ever stored. */
export const STORAGE_KEY = 'vaani.session.v1'
export const SETTINGS_KEY = 'vaani.settings.v1'

export function loadSession(): Session {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return newSession()
    const s = JSON.parse(raw) as Session
    if (s.version !== 1 || (s.formId && !FORMS.some((f) => f.id === s.formId))) return newSession()
    return s
  } catch {
    return newSession()
  }
}

export function useSession() {
  const [session, dispatch] = useReducer((s: Session, e: Event) => {
    try {
      return reduce(s, e)
    } catch (err) {
      console.warn('[vaani] rejected event', e.type, err)
      return s
    }
  }, undefined, loadSession)
  useEffect(() => {
    try {
      if (session.stage === 'start' && !session.formId) localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    } catch {
      /* storage unavailable (private mode) — continue without persistence */
    }
  }, [session])
  return [session, dispatch] as const
}

export interface Settings {
  /** Consent to send recorded answers and reply text to Smallest.ai via Vaani's server. */
  speechConsent: boolean
  /** Speak replies aloud (otherwise text only). */
  tts: boolean
  /** Opt-in: start listening automatically after Vaani finishes speaking. */
  handsFree: boolean
}

const DEFAULT_SETTINGS: Settings = { speechConsent: false, tts: true, handsFree: false }

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')
    // Migrate settings saved by earlier builds (premiumConsent → speechConsent; provider fields dropped).
    return {
      speechConsent: Boolean(raw.speechConsent ?? raw.premiumConsent ?? false),
      tts: raw.tts !== false,
      handsFree: Boolean(raw.handsFree),
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

export function clearAllLocalData() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(SETTINGS_KEY)
    localStorage.removeItem('vaani.speechAccess.v1')
  } catch {
    /* ignore */
  }
}
