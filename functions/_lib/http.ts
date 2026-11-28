/** Safe JSON responses: stable error codes, no upstream bodies, no secrets. */
export type ErrorCode =
  | 'paid_speech_disabled'
  | 'access_denied'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'bad_request'
  | 'unsupported_media'
  | 'payload_too_large'
  | 'audio_too_long'
  | 'audio_too_short'
  | 'text_too_long'
  | 'unsupported_language'
  | 'upstream_auth'
  | 'upstream_rate_limited'
  | 'upstream_timeout'
  | 'upstream_error'
  | 'method_not_allowed'

const STATUS: Record<ErrorCode, number> = {
  paid_speech_disabled: 503,
  access_denied: 401,
  quota_exceeded: 429,
  rate_limited: 429,
  bad_request: 400,
  unsupported_media: 415,
  payload_too_large: 413,
  audio_too_long: 413,
  audio_too_short: 400,
  text_too_long: 413,
  unsupported_language: 400,
  upstream_auth: 502,
  upstream_rate_limited: 503,
  upstream_timeout: 504,
  upstream_error: 502,
  method_not_allowed: 405,
}

export const NO_STORE = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...NO_STORE, ...headers } })
}

export function fail(code: ErrorCode, extra: Record<string, unknown> = {}): Response {
  return json({ error: code, ...extra }, STATUS[code])
}

export class HttpError extends Error {
  constructor(
    public code: ErrorCode,
    public extra: Record<string, unknown> = {},
  ) {
    super(code)
  }
}
