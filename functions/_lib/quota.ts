/**
 * Spend accounting for paid speech. Every paid request RESERVES its worst-case
 * estimated cost before the upstream call and is refused if that would exceed
 * the per-day or lifetime budget, or the per-client daily request count.
 *
 * - Durable Object ledger (VAANI_QUOTA_DO, preferred): the check-and-reserve
 *   runs as one atomic SQLite transaction inside a single object, so the caps
 *   hold even under concurrent requests.
 * - KV ledger (VAANI_QUOTA + ALLOW_KV_QUOTA=true): eventually consistent; a
 *   burst of concurrent requests can overshoot. For private/local testing only.
 */
import type { Env, KVLike } from './env'
import { HttpError } from './http'

const DAY_TTL = 60 * 60 * 48

export interface Reservation {
  microUsd: number
  day: string
}

function num(v: string | undefined, d: number) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : d
}

export function today(now = new Date()) {
  return now.toISOString().slice(0, 10)
}

function caps(env: Env) {
  return {
    dailyCap: Math.round(num(env.DAILY_BUDGET_USD, 0.25) * 1e6),
    lifetimeCap: Math.round(num(env.LIFETIME_BUDGET_USD, 1) * 1e6),
    perClient: Math.floor(num(env.PER_CLIENT_DAILY_REQUESTS, 80)),
  }
}

function ledger(env: Env) {
  const ns = env.VAANI_QUOTA_DO!
  return ns.get(ns.idFromName('global'))
}

async function readInt(kv: KVLike, key: string) {
  return Number((await kv.get(key)) ?? 0) || 0
}

export async function reserve(env: Env, client: string, microUsd: number, now = new Date()): Promise<Reservation> {
  const day = today(now)
  const c = caps(env)
  if (env.VAANI_QUOTA_DO) {
    let res: Response
    try {
      res = await ledger(env).fetch('https://ledger/reserve', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day, client, microUsd, ...c }),
      })
    } catch {
      // Fail closed: no ledger, no spending.
      throw new HttpError('paid_speech_disabled', { reason: 'quota_unavailable' })
    }
    const b = (await res.json().catch(() => null)) as { ok?: boolean; scope?: string } | null
    if (res.status === 429 && b?.scope) throw new HttpError(b.scope === 'client_daily' ? 'rate_limited' : 'quota_exceeded', { scope: b.scope })
    if (!res.ok || !b?.ok) throw new HttpError('paid_speech_disabled', { reason: 'quota_unavailable' })
    return { microUsd, day }
  }

  // KV fallback (non-atomic; opt-in only — enforced by paidStatus()).
  const kv = env.VAANI_QUOTA!
  const [spentDay, spentLife, clientReqs] = await Promise.all([
    readInt(kv, `spend:${day}`),
    readInt(kv, 'spend:lifetime'),
    readInt(kv, `req:${day}:${client}`),
  ])
  if (clientReqs >= c.perClient) throw new HttpError('rate_limited', { scope: 'client_daily' })
  if (spentDay + microUsd > c.dailyCap) throw new HttpError('quota_exceeded', { scope: 'daily' })
  if (spentLife + microUsd > c.lifetimeCap) throw new HttpError('quota_exceeded', { scope: 'lifetime' })
  await Promise.all([
    kv.put(`spend:${day}`, String(spentDay + microUsd), { expirationTtl: DAY_TTL }),
    kv.put('spend:lifetime', String(spentLife + microUsd)),
    kv.put(`req:${day}:${client}`, String(clientReqs + 1), { expirationTtl: DAY_TTL }),
  ])
  return { microUsd, day }
}

/** Return the reservation when the upstream call failed without billing (auth/rate-limit errors). */
export async function refund(env: Env, r: Reservation) {
  if (env.VAANI_QUOTA_DO) {
    await ledger(env)
      .fetch('https://ledger/refund', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) })
      .catch(() => {})
    return
  }
  const kv = env.VAANI_QUOTA!
  const [d, l] = await Promise.all([readInt(kv, `spend:${r.day}`), readInt(kv, 'spend:lifetime')])
  await Promise.all([
    kv.put(`spend:${r.day}`, String(Math.max(0, d - r.microUsd)), { expirationTtl: DAY_TTL }),
    kv.put('spend:lifetime', String(Math.max(0, l - r.microUsd))),
  ])
}
