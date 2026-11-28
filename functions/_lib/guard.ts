import type { Env } from './env'
import { HttpError } from './http'

export interface PaidStatus {
  enabled: boolean
  reason?: 'disabled' | 'missing_key' | 'missing_access_token' | 'missing_quota_store'
  quota?: 'atomic' | 'kv'
}

/**
 * Paid speech is available only when ALL server-side protections exist:
 * explicit enable flag, API key, access token and an atomic quota ledger
 * (Durable Object) — or the KV ledger with an explicit ALLOW_KV_QUOTA opt-in.
 * There is intentionally no "public, unmetered" mode.
 */
/** Open voice access (no code) is allowed only with the atomic ledger, never with KV. */
export function accessOpen(env: Env): boolean {
  return env.VOICE_ACCESS === 'open' && !!env.VAANI_QUOTA_DO
}

export function paidStatus(env: Env): PaidStatus {
  if (env.PAID_SPEECH_ENABLED !== 'true') return { enabled: false, reason: 'disabled' }
  if (!env.SMALLEST_API_KEY) return { enabled: false, reason: 'missing_key' }
  if (!accessOpen(env) && (!env.VAANI_ACCESS_TOKEN || env.VAANI_ACCESS_TOKEN.length < 8)) return { enabled: false, reason: 'missing_access_token' }
  // A strict spending cap needs the atomic Durable Object ledger. The KV ledger is
  // eventually consistent and is accepted only with an explicit opt-in.
  if (env.VAANI_QUOTA_DO) return { enabled: true, quota: 'atomic' }
  if (env.VAANI_QUOTA && env.ALLOW_KV_QUOTA === 'true') return { enabled: true, quota: 'kv' }
  return { enabled: false, reason: 'missing_quota_store' }
}

export function timingSafeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a)
  const eb = new TextEncoder().encode(b)
  let diff = ea.length ^ eb.length
  const n = Math.max(ea.length, eb.length)
  for (let i = 0; i < n; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0)
  return diff === 0
}

/** Throws HttpError unless paid speech is enabled and the caller presents the access token. */
export function requirePaidAccess(request: Request, env: Env) {
  const st = paidStatus(env)
  if (!st.enabled) throw new HttpError('paid_speech_disabled', { reason: st.reason })
  if (accessOpen(env)) return
  const token = request.headers.get('x-vaani-access') ?? ''
  if (!token || !timingSafeEqual(token, env.VAANI_ACCESS_TOKEN!)) throw new HttpError('access_denied')
}

/** Same-origin check: rejects cross-site browser calls (defence in depth, not a cost control). */
export function requireSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) throw new HttpError('access_denied', { reason: 'cross_origin' })
}

export async function clientId(request: Request): Promise<string> {
  const ip = request.headers.get('cf-connecting-ip') ?? 'local'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`vaani:${ip}`))
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('')
}
