#!/usr/bin/env node
/**
 * Proves the QuotaLedger Durable Object enforces caps atomically under
 * concurrency, using the real local Workers runtime (workerd). No paid calls.
 *
 *   npx wrangler dev -c workers/quota/wrangler.toml --port 8789 --var QUOTA_TEST_ROUTES:true
 *   node scripts/quota-concurrency-check.mjs [http://localhost:8789]
 *
 * The /__test/ routes exist only when QUOTA_TEST_ROUTES=true is passed on the
 * command line; they are never enabled in wrangler.toml or production.
 */
const BASE = process.argv[2] ?? 'http://localhost:8789'
const day = new Date().toISOString().slice(0, 10)
let failures = 0
const check = (label, cond, detail) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}  ${detail}`)
  if (!cond) failures++
}

async function burst(ledger, n, make) {
  const res = await Promise.all(
    Array.from({ length: n }, (_, i) =>
      fetch(`${BASE}/__test/reserve?ledger=${ledger}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(make(i)) }).then(async (r) => ({ status: r.status, body: await r.json() })),
    ),
  )
  return res
}
async function usage(ledger) {
  return (await fetch(`${BASE}/__test/usage?ledger=${ledger}&day=${day}`)).json()
}

// 1. Daily cap: 200 concurrent reservations of 10,000 µ$ against a 500,000 µ$ cap → exactly 50 succeed.
{
  const L = `daily-${Date.now()}`
  const res = await burst(L, 200, (i) => ({ day, client: `c${i}`, microUsd: 10000, dailyCap: 500000, lifetimeCap: 1e9, perClient: 1000 }))
  const ok = res.filter((r) => r.status === 200).length
  const u = await usage(L)
  check('daily cap under 200 concurrent requests', ok === 50 && u.day === 500000, `accepted=${ok} spent=${u.day}/500000`)
  check('refusals carry the right scope', res.filter((r) => r.status === 429).every((r) => r.body.scope === 'daily'), '')
}
// 2. Lifetime cap: tighter than daily.
{
  const L = `life-${Date.now()}`
  const res = await burst(L, 100, (i) => ({ day, client: `c${i}`, microUsd: 7000, dailyCap: 1e9, lifetimeCap: 100000, perClient: 1000 }))
  const ok = res.filter((r) => r.status === 200).length
  const u = await usage(L)
  check('lifetime cap under 100 concurrent requests', ok === 14 && u.lifetime === 98000, `accepted=${ok} lifetime=${u.lifetime}/100000`)
}
// 3. Per-client daily request limit.
{
  const L = `client-${Date.now()}`
  const res = await burst(L, 60, () => ({ day, client: 'same-client', microUsd: 1, dailyCap: 1e9, lifetimeCap: 1e9, perClient: 10 }))
  const ok = res.filter((r) => r.status === 200).length
  check('per-client limit under 60 concurrent requests', ok === 10, `accepted=${ok}/10`)
}
// 4. Input validation.
{
  const L = `bad-${Date.now()}`
  const res = await burst(L, 1, () => ({ day: 'yesterday', client: 'x', microUsd: -5, dailyCap: 1, lifetimeCap: 1, perClient: 1 }))
  check('rejects malformed reservations', res[0].status === 400, `status=${res[0].status}`)
}
console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll quota checks passed')
process.exit(failures ? 1 : 0)
