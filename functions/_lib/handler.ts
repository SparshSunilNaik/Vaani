import type { Ctx } from './env'
import { fail, HttpError } from './http'

/** Wraps a handler: converts HttpError to safe JSON, hides everything else, logs one PII-free line. */
export function handle(route: string, fn: (c: Ctx) => Promise<Response>) {
  return async (c: Ctx): Promise<Response> => {
    const t0 = Date.now()
    let res: Response
    try {
      res = await fn(c)
    } catch (e) {
      if (e instanceof HttpError) {
        // Never echo upstream bodies or internal details beyond whitelisted fields.
        const { reason, scope, maxMs } = e.extra as Record<string, unknown>
        res = fail(e.code, Object.fromEntries(Object.entries({ reason, scope, maxMs }).filter(([, v]) => v !== undefined)))
      } else {
        res = fail('upstream_error')
      }
    }
    console.log(JSON.stringify({ route, status: res.status, ms: Date.now() - t0 }))
    return res
  }
}
