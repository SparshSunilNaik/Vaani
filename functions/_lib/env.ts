/** Minimal KV surface we use (structurally compatible with Cloudflare's KVNamespace). */
export interface KVLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>
}

/**
 * Pages Functions environment. Secrets (SMALLEST_API_KEY, VAANI_ACCESS_TOKEN)
 * are set as encrypted variables in Cloudflare or in the git-ignored .dev.vars.
 * Nothing here is ever exposed to the browser bundle.
 */
export interface Env {
  SMALLEST_API_KEY?: string
  /** Shared access token required in the `x-vaani-access` header for paid speech. */
  VAANI_ACCESS_TOKEN?: string
  /** Must be exactly "true" to enable paid speech at all. */
  PAID_SPEECH_ENABLED?: string
  /** KV namespace for persistent usage accounting. Paid speech is refused without it. */
  VAANI_QUOTA?: KVLike
  /** Estimated spend cap per UTC day (USD). Default 0.25. */
  DAILY_BUDGET_USD?: string
  /** Estimated lifetime spend cap for this deployment (USD). Default 1.00. */
  LIFETIME_BUDGET_USD?: string
  /** Requests per client (hashed IP) per UTC day. Default 80. */
  PER_CLIENT_DAILY_REQUESTS?: string
}

export interface Ctx {
  request: Request
  env: Env
  waitUntil?: (p: Promise<unknown>) => void
}
