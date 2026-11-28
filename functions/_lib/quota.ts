/**
 * Persistent usage accounting in Workers KV.
 *
 * Every paid request RESERVES its worst-case estimated cost before the upstream
 * call and is refused if that would exceed the per-day or lifetime budget, or
 * the per-client daily request count. KV is eventually consistent, so
 * concurrent requests may overshoot by a few requests; the access token keeps
 * concurrency small. For strict guarantees, move this to a Durable Object
 * (see docs/CLOUDFLARE-DEPLOYMENT.md).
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

async function readInt(kv: KVLike, key: string) {
  return Number((await kv.get(key)) ?? 0) || 0
}

export async function reserve(env: Env, client: string, microUsd: number, now = new Date()): Promise<Reservation> {
  const kv = env.VAANI_QUOTA!
  const day = today(now)
  const dailyCap = Math.round(num(env.DAILY_BUDGET_USD, 0.25) * 1e6)
  const lifeCap = Math.round(num(env.LIFETIME_BUDGET_USD, 1) * 1e6)
  const perClient = num(env.PER_CLIENT_DAILY_REQUESTS, 80)

  const [spentDay, spentLife, clientReqs] = await Promise.all([
    readInt(kv, `spend:${day}`),
    readInt(kv, 'spend:lifetime'),
    readInt(kv, `req:${day}:${client}`),
  ])
  if (clientReqs >= perClient) throw new HttpError('rate_limited', { scope: 'client_daily' })
  if (spentDay + microUsd > dailyCap) throw new HttpError('quota_exceeded', { scope: 'daily' })
  if (spentLife + microUsd > lifeCap) throw new HttpError('quota_exceeded', { scope: 'lifetime' })

  await Promise.all([
    kv.put(`spend:${day}`, String(spentDay + microUsd), { expirationTtl: DAY_TTL }),
    kv.put('spend:lifetime', String(spentLife + microUsd)),
    kv.put(`req:${day}:${client}`, String(clientReqs + 1), { expirationTtl: DAY_TTL }),
  ])
  return { microUsd, day }
}

/** Return the reservation when the upstream call failed without billing (e.g. auth/validation error). */
export async function refund(env: Env, r: Reservation) {
  const kv = env.VAANI_QUOTA!
  const [d, l] = await Promise.all([readInt(kv, `spend:${r.day}`), readInt(kv, 'spend:lifetime')])
  await Promise.all([
    kv.put(`spend:${r.day}`, String(Math.max(0, d - r.microUsd)), { expirationTtl: DAY_TTL }),
    kv.put('spend:lifetime', String(Math.max(0, l - r.microUsd))),
  ])
}

export async function usage(env: Env, now = new Date()) {
  const kv = env.VAANI_QUOTA
  if (!kv) return null
  const [d, l] = await Promise.all([readInt(kv, `spend:${today(now)}`), readInt(kv, 'spend:lifetime')])
  return {
    todayUsd: d / 1e6,
    lifetimeUsd: l / 1e6,
    dailyBudgetUsd: num(env.DAILY_BUDGET_USD, 0.25),
    lifetimeBudgetUsd: num(env.LIFETIME_BUDGET_USD, 1),
  }
}
