/**
 * QuotaLedger — atomic spend accounting for Vaani's paid speech.
 *
 * One global object (idFromName('global')). Every reservation runs inside a
 * single synchronous `transactionSync` (read → check caps → write) with no
 * `await` in between, which Durable Objects execute atomically: concurrent
 * requests cannot interleave, so the daily cap, lifetime cap and per-client
 * request limit can never be exceeded. (Cloudflare docs: SQLite storage API,
 * "Rules of Durable Objects".)
 *
 * Interface (internal, reached only through the Pages binding — not public):
 *   POST /reserve { day, client, microUsd, dailyCap, lifetimeCap, perClient }
 *        → 200 { ok: true } | 429 { ok: false, scope }
 *   POST /refund  { day, microUsd } → 200 { ok: true }
 *   GET  /usage?day=YYYY-MM-DD → { day, lifetime }
 */
import { DurableObject } from 'cloudflare:workers'

interface ReserveReq {
  day: string
  client: string
  microUsd: number
  dailyCap: number
  lifetimeCap: number
  perClient: number
}

const int = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : null)
const DAY = /^\d{4}-\d{2}-\d{2}$/

export class QuotaLedger extends DurableObject {
  private sql: SqlStorage

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`CREATE TABLE IF NOT EXISTS spend (k TEXT PRIMARY KEY, micro INTEGER NOT NULL)`)
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reqs (day TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, client))`)
  }

  private get(k: string): number {
    const row = this.sql.exec<{ micro: number }>(`SELECT micro FROM spend WHERE k = ?`, k).toArray()[0]
    return row?.micro ?? 0
  }
  private set(k: string, v: number) {
    this.sql.exec(`INSERT INTO spend (k, micro) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET micro = excluded.micro`, k, v)
  }

  /** Atomic check-and-reserve. */
  reserve(r: ReserveReq): { ok: true } | { ok: false; scope: 'client_daily' | 'daily' | 'lifetime' } {
    return this.ctx.storage.transactionSync(() => {
      const day = this.get(`day:${r.day}`)
      const life = this.get('lifetime')
      const reqRow = this.sql.exec<{ n: number }>(`SELECT n FROM reqs WHERE day = ? AND client = ?`, r.day, r.client).toArray()[0]
      const n = reqRow?.n ?? 0
      if (n >= r.perClient) return { ok: false as const, scope: 'client_daily' as const }
      if (day + r.microUsd > r.dailyCap) return { ok: false as const, scope: 'daily' as const }
      if (life + r.microUsd > r.lifetimeCap) return { ok: false as const, scope: 'lifetime' as const }
      this.set(`day:${r.day}`, day + r.microUsd)
      this.set('lifetime', life + r.microUsd)
      this.sql.exec(`INSERT INTO reqs (day, client, n) VALUES (?, ?, 1) ON CONFLICT(day, client) DO UPDATE SET n = n + 1`, r.day, r.client)
      // Keep the per-client table small: drop rows older than the current day.
      this.sql.exec(`DELETE FROM reqs WHERE day < ?`, r.day)
      return { ok: true as const }
    })
  }

  refund(day: string, microUsd: number) {
    this.ctx.storage.transactionSync(() => {
      this.set(`day:${day}`, Math.max(0, this.get(`day:${day}`) - microUsd))
      this.set('lifetime', Math.max(0, this.get('lifetime') - microUsd))
    })
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    try {
      if (request.method === 'POST' && url.pathname === '/reserve') {
        const b = (await request.json()) as Partial<ReserveReq>
        const r: ReserveReq = {
          day: String(b.day),
          client: String(b.client).slice(0, 32),
          microUsd: int(b.microUsd) ?? -1,
          dailyCap: int(b.dailyCap) ?? -1,
          lifetimeCap: int(b.lifetimeCap) ?? -1,
          perClient: int(b.perClient) ?? -1,
        }
        if (!DAY.test(r.day) || !r.client || [r.microUsd, r.dailyCap, r.lifetimeCap, r.perClient].some((x) => x < 0)) {
          return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
        }
        const res = this.reserve(r)
        return Response.json(res, { status: res.ok ? 200 : 429 })
      }
      if (request.method === 'POST' && url.pathname === '/refund') {
        const b = (await request.json()) as { day?: string; microUsd?: number }
        if (!DAY.test(String(b.day)) || int(b.microUsd) === null) return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
        this.refund(String(b.day), b.microUsd!)
        return Response.json({ ok: true })
      }
      if (request.method === 'GET' && url.pathname === '/usage') {
        const day = url.searchParams.get('day') ?? ''
        if (!DAY.test(day)) return Response.json({ error: 'bad_request' }, { status: 400 })
        return Response.json({ day: this.get(`day:${day}`), lifetime: this.get('lifetime') })
      }
    } catch {
      return Response.json({ ok: false, error: 'bad_request' }, { status: 400 })
    }
    return new Response('Not found', { status: 404 })
  }
}

/** `Env` comes from worker-configuration.d.ts (`wrangler types`). QUOTA_TEST_ROUTES is a
 *  command-line-only local testing flag (`wrangler dev --var QUOTA_TEST_ROUTES:true`), never configured. */
export default {
  /** The Worker itself exposes nothing publicly; it only hosts the Durable Object. */
  async fetch(request: Request, env: Env & { QUOTA_TEST_ROUTES?: string }): Promise<Response> {
    const url = new URL(request.url)
    if (env.QUOTA_TEST_ROUTES === 'true' && url.pathname.startsWith('/__test/')) {
      const stub = env.LEDGER.get(env.LEDGER.idFromName(url.searchParams.get('ledger') ?? 'test'))
      return stub.fetch(new Request(new URL(url.pathname.replace('/__test', ''), 'http://ledger').toString() + url.search, request))
    }
    return new Response('Not found', { status: 404 })
  },
}
