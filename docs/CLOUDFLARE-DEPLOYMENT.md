# Deploying Vaani to Cloudflare Pages (owner-run; not yet deployed)

Vaani has two deployable pieces:

| Piece | What | Where it lives | Needed for |
|---|---|---|---|
| **Pages project `vaani`** | Static site (`dist/`) plus Pages Functions (`functions/api/speech/*`) | Git integration with this repo | Everything |
| **Worker `vaani-quota`** | Hosts the `QuotaLedger` Durable Object (SQLite-backed, Workers **Free** plan eligible) | `workers/quota/` | Voice only |

**Pages cannot define Durable Objects itself.** The ledger lives in this small separate Worker and is bound to the Pages project (per Cloudflare's Pages bindings docs).

## Prerequisites

- [ ] **Rotate the Smallest.ai API key first.** The current key appeared in an AI conversation. In the Smallest.ai console, create a new key, revoke the old one, and put the new one only into `.dev.vars` (local) and the Cloudflare secret (below). Never paste it into chat, code, screenshots or recordings.
- [ ] A Cloudflare account (Free plan is enough) and access to this GitHub repo.
- [ ] Choose an **access code**: 12 or more random characters, shared only with judges and testers.
- [ ] Decide budgets. Suggested: `DAILY_BUDGET_USD=0.50`, `LIFETIME_BUDGET_USD=3.00`, `PER_CLIENT_DAILY_REQUESTS=80`.

## Step 1 — Deploy the site (voice off; safe default)

1. Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → `SparshSunilNaik/Vaani`.
2. Fill in the build settings:

   | Setting | Value |
   |---|---|
   | Production branch | `main` |
   | Framework preset | React (Vite) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | *(leave empty)* |

3. **Settings → Variables and Secrets** → add `NODE_VERSION` = `22` (plain text). Locally it was built with Node 26; 22 or newer is required.
4. **Save and Deploy**. Pages discovers `functions/` automatically.
5. Check:
   - `https://<project>.pages.dev` loads.
   - `https://<project>.pages.dev/api/speech/config` shows `"available": false`.
   - The app says "Voice isn't set up". Typing completes the form and the PDF downloads.

   At this stage nothing can spend money.

## Step 2 — Deploy the quota ledger Worker (free)

```bash
npx wrangler login                      # opens the browser; approve
cd workers/quota
npx wrangler deploy                     # creates Worker "vaani-quota" with the QuotaLedger Durable Object
cd ../..
```

- `workers_dev = false`, so the Worker gets **no public URL**. It is reachable only through bindings.
- Its local-only test routes stay disabled unless `QUOTA_TEST_ROUTES` is passed on the command line, and that is never set in deployments.

## Step 3 — Bind the ledger to Pages and add secrets

In the Pages project → **Settings**:

1. **Bindings → Add → Durable Object**:
   - Variable name: `VAANI_QUOTA_DO`
   - Durable Object namespace: `vaani-quota` / `QuotaLedger`
   - Add it to **both Production and Preview**.
2. **Variables and Secrets**:

   | Name | Type | Value |
   |---|---|---|
   | `SMALLEST_API_KEY` | **Secret** (encrypted) | the **new** key |
   | `VAANI_ACCESS_TOKEN` | **Secret** (encrypted) | your access code |
   | `PAID_SPEECH_ENABLED` | Plain text | `true` |
   | `DAILY_BUDGET_USD` | Plain text | e.g. `0.50` |
   | `LIFETIME_BUDGET_USD` | Plain text | e.g. `3.00` |
   | `PER_CLIENT_DAILY_REQUESTS` | Plain text | e.g. `80` |

   **Do not** set `ALLOW_KV_QUOTA`. That non-atomic mode is for private local testing only.

3. **Deployments → Retry deployment** (bindings and variables apply on the next deploy).

CLI alternative for the secrets (prompts for the value; nothing is typed into files):

```bash
npx wrangler pages secret put SMALLEST_API_KEY --project-name vaani
npx wrangler pages secret put VAANI_ACCESS_TOKEN --project-name vaani
```

## Step 4 — Verify voice

1. `GET /api/speech/config` → `"available": true`.
2. Open the site over **HTTPS** (`*.pages.dev` is HTTPS; browsers block the microphone on plain HTTP). Choose a language, tick **Allow voice**, enter the access code, and answer one question by voice.
3. In the Smallest.ai console, confirm usage appears and roughly matches expectations: about $0.004 per minute of speech, about $0.02 per 1,000 characters of reply.
4. Optional, with no credits spent: `E2E_BASE_URL=https://<project>.pages.dev npx playwright test`. These tests mock the speech API.

## How spending is protected

| Control | Where | Strength |
|---|---|---|
| Key only on the server (encrypted secret); never in the bundle; no `VITE_*` secrets | Pages | ✅ |
| Paid speech off unless flag, key, access code **and** ledger are all present | `functions/_lib/guard.ts` | ✅ |
| Access code (`x-vaani-access`, constant-time compare); same-origin check | Pages Functions | ✅ (a shared secret, not per-user identity) |
| Fixed models; server-chosen voices; languages en/hi/kn only | Functions | ✅ |
| STT input: WAV PCM 16 kHz mono 16-bit, 0.3–30 s, ≤ 1.1 MB; duration computed server-side | Functions | ✅ |
| TTS input: ≤ 400 characters, ≤ 4 KB body | Functions | ✅ |
| **Atomic** daily, lifetime and per-client caps, reserved before every paid call; **fails closed** if the ledger is unreachable | Durable Object | ✅ verified locally under 200 concurrent requests |
| Upstream timeouts (15–20 s); at most one retry (429/5xx/network); sanitised errors | Functions | ✅ |
| Per-client limit keyed on a hashed IP | Durable Object | ⚠️ Weak per-user signal (shared/rotating IPs). The **global caps are the real spend bound.** |
| Estimated costs use published prices | Functions | ⚠️ Estimates, not billing. Keep a margin, and check the Smallest.ai console. |

**Public access policy:** voice requires the access code. **Unrestricted public voice access is not approved.** The atomic caps bound the worst-case spend even if the code leaks, but a leak would let others use up the day's allowance. Rotate the access code by updating the `VAANI_ACCESS_TOKEN` secret and redeploying.

## Costs

| Item | Cost | Source |
|---|---|---|
| Cloudflare Pages + Functions | Free plan | — |
| Durable Objects (Free plan) | 100,000 requests/day, 5 GB storage; SQLite-backed only | developers.cloudflare.com/durable-objects/platform/pricing |
| Smallest.ai Pulse | ≈ $0.003–0.004 / min | published pay-as-you-go prices, checked 28 Nov 2026 |
| Smallest.ai Lightning v3.1 Pro | ≈ $0.195 / 10K characters | published pay-as-you-go prices, checked 28 Nov 2026 |

## Local equivalents

```bash
npm run dev:quota     # Worker + Durable Object on :8789 (local SQLite)
npm run dev:full      # build + `wrangler pages dev dist --do VAANI_QUOTA_DO=QuotaLedger@vaani-quota` on :8788
```

`npm run dev` (Vite, port 5173) has no Functions, so it shows the credential-free typing mode.
