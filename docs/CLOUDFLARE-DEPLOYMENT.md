# Deploying Vaani to Cloudflare Pages (future session)

Vaani is a static Vite build plus three small **Pages Functions** under `functions/api/speech/` for the optional Smallest.ai speech.

**The app works fully with no secrets.** With nothing configured, the speech endpoints report "unavailable", the premium options are disabled in the UI, and browser-native speech plus typing work as before.

| Setting | Value |
|---|---|
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` |
| Production branch | `main` |
| Functions directory | `functions/` (detected automatically by Pages) |
| Node version | `NODE_VERSION=22` (built and tested locally with Node 26) |

## A. Deploy without premium speech (safe default)

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → `SparshSunilNaik/Vaani`.
2. Use the build settings above and add `NODE_VERSION=22`. Then **Save and Deploy**.
3. `GET https://<project>.pages.dev/api/speech/config` returns `"available": false` with reason `disabled`. That is expected. No paid call can happen.

## B. Enable Smallest.ai speech (paid; protected)

Paid speech only turns on when **all four** protections are present. This is enforced in `functions/_lib/guard.ts`, and missing any one keeps it off.

| # | What | Where (Pages → Settings → Variables and Secrets / Bindings) |
|---|---|---|
| 1 | `SMALLEST_API_KEY` | **Secret** (encrypted). Production and Preview. |
| 2 | `VAANI_ACCESS_TOKEN` | **Secret**, 8 or more random characters. Users must enter this "access code" in the app. Hand it only to judges and testers. |
| 3 | `PAID_SPEECH_ENABLED` | Plain variable, exactly `true`. |
| 4 | `VAANI_QUOTA` | **KV namespace binding**. Create the namespace first (Workers & Pages → KV → Create, e.g. `vaani-quota`), then bind it as `VAANI_QUOTA`. |

Optional budgets (plain variables):

| Variable | Default | Meaning |
|---|---|---|
| `DAILY_BUDGET_USD` | 0.25 | Estimated spend cap per UTC day |
| `LIFETIME_BUDGET_USD` | 1.00 | Estimated spend cap for the deployment's lifetime (stored in KV) |
| `PER_CLIENT_DAILY_REQUESTS` | 80 | Requests per client (hashed IP) per UTC day |

CLI equivalents (requires `wrangler login`; secrets are prompted, never typed into files):

```bash
npx wrangler kv namespace create vaani-quota
npx wrangler pages secret put SMALLEST_API_KEY --project-name vaani
npx wrangler pages secret put VAANI_ACCESS_TOKEN --project-name vaani
# PAID_SPEECH_ENABLED=true and the KV binding: set in the dashboard (Settings → Bindings / Variables)
```

After redeploying, `/api/speech/config` should show `"available": true`. Open the app, choose **Smallest.ai Pulse** and/or **Lightning** on the Form step, tick the Smallest.ai consent, and enter the access code.

### How spend is protected (and the remaining gap)

- **Server-side only.** The browser never sees the key, and no `VITE_` variable holds a credential. The functions are not a general proxy: models are fixed, voices are chosen by the server per language, languages are limited to en/hi/kn, and both endpoints only accept their own narrow input shapes.
- **Input limits before any paid call:**
  - STT accepts WAV PCM only, 16 kHz mono 16-bit, 0.3–30 s, at most 1.1 MB. Duration is computed from the audio header, not taken from the client.
  - TTS accepts at most 400 characters and a 4 KB body.
- **Access gate:** the `x-vaani-access` header must match `VAANI_ACCESS_TOKEN` (compared in constant time). Cross-origin browser calls are rejected.
- **Persistent quota in KV:**
  - Each request reserves its estimated worst-case cost first, against the daily cap, the lifetime cap and the per-client daily request count.
  - The reservation is refunded only if the upstream rejected the request without billing (auth or rate-limit errors).
- **Upstream calls:** 15–20 s timeouts, at most one retry (on 429/5xx/network only), and safe error codes. Upstream bodies are never forwarded.
- **Gap:** Workers KV is eventually consistent, so a burst of concurrent requests can overshoot the cap by a few requests. The access token keeps the audience small enough for a hackathon. For a public launch, move `reserve()` into a **Durable Object**, which needs a small separate Worker because Pages projects cannot define Durable Objects, or use an account-level spend limit with the provider.
- **Until then, do not set `PAID_SPEECH_ENABLED=true` on a deployment whose access code is public.**

## Local development with Functions

```bash
cp .dev.vars.example .dev.vars      # fill in SMALLEST_API_KEY and VAANI_ACCESS_TOKEN; git-ignored
npm run dev:full                    # build + wrangler pages dev on http://localhost:8788 (local KV)
```

`npm run dev` (Vite, port 5173) still works for UI work. It has no Functions, so premium speech shows as unavailable.

## Smoke test after deploy

1. In desktop Chrome, run the full flow with browser speech.
2. If premium is enabled, run one Pulse answer and one Lightning reply, then check the Smallest.ai console usage.
3. `E2E_BASE_URL=https://<project>.pages.dev npx playwright test`. These tests mock the speech API and never spend credits.
