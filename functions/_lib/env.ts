/** Minimal KV surface we use (structurally compatible with Cloudflare's KVNamespace). */
export interface KVLike {
  get(key: string): Promise<string | null>
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>
}

/** Minimal Durable Object namespace surface (structurally compatible with Cloudflare's). */
export interface DONamespaceLike {
  idFromName(name: string): unknown
  get(id: unknown): { fetch(input: string | Request, init?: RequestInit): Promise<Response> }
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
  /**
   * "open" = no access code needed (owner decision for the hackathon demo). Only honoured
   * when the ATOMIC Durable Object ledger is bound, so spend stays strictly capped.
   * Anything else = the access code is required.
   */
  VOICE_ACCESS?: string
  /** Must be exactly "true" to enable paid speech at all. */
  PAID_SPEECH_ENABLED?: string
  /**
   * ATOMIC quota ledger: Durable Object namespace from the separate `vaani-quota`
   * Worker (workers/quota). Required for paid speech unless ALLOW_KV_QUOTA=true.
   */
  VAANI_QUOTA_DO?: DONamespaceLike
  /** Non-atomic KV fallback — only honoured when ALLOW_KV_QUOTA is exactly "true" (private/local testing). */
  VAANI_QUOTA?: KVLike
  ALLOW_KV_QUOTA?: string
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
