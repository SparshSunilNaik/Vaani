# Vaani on Cloudflare — production deployment

**Live:** https://vaani-2gz.pages.dev (Cloudflare Pages, Free plan). The project name is `vaani`; the `vaani.pages.dev` subdomain was already taken globally, so Cloudflare assigned `vaani-2gz`.

## What was deployed (28 Nov 2026)

| Resource | Type | How it was created | Notes |
|---|---|---|---|
| Pages project **`vaani`** | Cloudflare Pages, **Git-integrated** with `SparshSunilNaik/Vaani` | Cloudflare REST API (`POST /accounts/{id}/pages/projects`, `source.type = github`), after the owner authorised the Cloudflare GitHub app once in the dashboard | Production branch `main`. Build: `npm run build` → `dist`. Node 22 (from `.node-version`). **Preview deployments: off.** PR comments: off. |
| Worker **`vaani-quota`** | Worker hosting the `QuotaLedger` **SQLite-backed Durable Object** (Free-plan eligible) | `npx wrangler deploy -c workers/quota/wrangler.toml` | `workers_dev = false`, `preview_urls = false`, no routes, so there is **no public URL**. Reachable only through the Pages binding. |
| Binding `VAANI_QUOTA_DO` | Durable Object binding (Pages → `vaani-quota` / `QuotaLedger`) | Declared in the committed root `wrangler.toml` | Production and preview |
| Secret `VAANI_ACCESS_TOKEN` | Encrypted Pages secret (production) | `wrangler pages secret put` (value piped from a git-ignored local file) | The voice access code. Never in the repo, the bundle or URLs. |
| Secret `SMALLEST_API_KEY` | Encrypted Pages secret (production) | Same (piped from the git-ignored `.dev.vars`) | See "Voice status" below |

Nothing else in the account was created or changed. No DNS records, custom domains, tunnels, KV namespaces or GitHub Actions are used.

## Voice status (28 Nov 2026)

- **Voice is ON in production with NO access code** (`VOICE_ACCESS = "open"`). This was the owner's decision for the hackathon demo, to remove friction.
  - Anyone with the URL can use voice.
  - Spend through Vaani stays strictly bounded by the **atomic** Durable Object ledger: $0.25/day, $0.90 lifetime, 80 requests per visitor per day.
  - Open mode is refused by the server unless that ledger is bound.
  - To require the code again, set `VOICE_ACCESS = "code"` in `wrangler.toml` and push. The `VAANI_ACCESS_TOKEN` secret is kept.
- **Owner-accepted exception.** The Smallest.ai key was **not rotated**, although it appeared in an earlier AI conversation. The owner explicitly instructed deployment with it: the key belongs to a friend, who has no other key.
- **Residual risk.** Vaani's caps limit spending *through Vaani* only. Anyone holding the key could call Smallest.ai directly. Rotate it as soon as a new key can be created (procedure below).

Production verification on the live site:

| Check | Result |
|---|---|
| **Zero-spend ledger test.** Production deployed with `LIFETIME_BUDGET_USD="0"`. | Valid TTS, English STT and Kannada STT requests were all refused with `quota_exceeded/lifetime` in 0.15–0.46 s, before any upstream call. The cap was then restored to 0.90. |
| Wrong or missing access code | 401 |
| Cross-origin request | 401 |
| Text over 400 characters | 413 |
| Unsupported language | 400 |
| Real Lightning → Pulse round trip, English / Hindi / Kannada | All 200. TTS 1.4–1.6 s, STT 0.8–0.9 s, transcripts correct. Kannada uses the India-region stream and works from Cloudflare. |
| Real Chrome with the physical microphone → live site | English multi-field answer, Hindi correction and Kannada correction all transcribed correctly, about 2.1 s each |
| Browser suite against the live URL (speech mocked) | 32/32 on desktop and mobile |
| Secret scan | Public assets contain no key-shaped strings, provider host or access code |
| **Fail-closed when the ledger is unreachable** | Verified by unit tests and locally. Not forced in production, because breaking the live binding would be unsafe. |

## How deployment works

- **Automatic redeploys.** Every push to `main` triggers a production build and deployment (Git integration). There are no preview builds for other branches.
- **Configuration lives in Git.** The root [`wrangler.toml`](../wrangler.toml) is the source of truth for runtime variables and the Durable Object binding. Cloudflare shows these read-only in the dashboard. Change them by committing.
- **Secrets are never in Git.** They are set with `wrangler pages secret put NAME --project-name vaani`, which reads the value from stdin and stores it encrypted.
- **Ledger changes.** If you change `workers/quota/`, redeploy it with `npx wrangler deploy -c workers/quota/wrangler.toml`. Push-to-deploy does not cover this Worker.

### Production vs preview

| Setting | Production (top level of `wrangler.toml`) | Preview (`[env.preview]`) |
|---|---|---|
| `PAID_SPEECH_ENABLED` | `"true"` | always `"false"` |
| `DAILY_BUDGET_USD` | `0.25` | `0` |
| `LIFETIME_BUDGET_USD` | `0.90` (keeps cumulative spend under the approved $1, including the ~$0.05 already used in development) | `0` |
| `PER_CLIENT_DAILY_REQUESTS` | `80` | `0` |
| Secrets | `VAANI_ACCESS_TOKEN`, `SMALLEST_API_KEY` | none |
| Deployments | every push to `main` | disabled |

## Spending protection

Paid speech needs all four of these: `PAID_SPEECH_ENABLED="true"`, `SMALLEST_API_KEY`, `VAANI_ACCESS_TOKEN`, and the `VAANI_QUOTA_DO` ledger.

- Every paid request first **atomically reserves** its worst-case estimated cost in the Durable Object, against the daily cap, the lifetime cap and a per-client daily request count.
- If the ledger refuses or is unreachable, the request is refused **before** any call to Smallest.ai (fail closed).
- Input is bounded: speech-to-text at most 30 s of 16 kHz WAV, text-to-speech at most 400 characters. Models are fixed and voices are chosen server-side.
- Upstream calls have 15–20 s timeouts and at most one retry.

Limitations:

- Costs are **estimates** from published prices (Pulse ≈ $0.004/min, Lightning Pro ≈ $0.195/10K characters). The Smallest.ai console is the source of truth.
- The per-client limit uses a hashed IP, which is a weak per-person signal. The global caps are the real bound.
- Voice access is **open** (owner decision). Abuse can at most use up the daily or lifetime allowance; it cannot exceed it. The per-visitor limit is keyed on a hashed IP, which is weak, so the global caps are the real bound.

## Routine procedures

### Rotate the Smallest.ai key (recommended as soon as possible; repeat if ever exposed)

1. In the Smallest.ai console, create a new key and revoke the old one.
2. Put the new key in the git-ignored `.dev.vars` (`SMALLEST_API_KEY=...`).
3. Upload it without printing it:
   ```bash
   grep '^SMALLEST_API_KEY=' .dev.vars | cut -d= -f2- | tr -d '\n' \
     | npx wrangler pages secret put SMALLEST_API_KEY --project-name vaani
   ```
4. Redeploy so the new secret takes effect: push any commit, or retry the latest deployment in the dashboard.

### Rotate the voice access code

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(18))" > .local-secrets/production-access-code.txt
tr -d '\n' < .local-secrets/production-access-code.txt | npx wrangler pages secret put VAANI_ACCESS_TOKEN --project-name vaani
```

Then redeploy. Testers need the new code.

### Emergency: turn off paid voice immediately

Use either method. Both take effect within about a minute, and the app keeps working by typing.

- **Fastest, no build needed.** Delete the key secret, then redeploy:
  ```bash
  npx wrangler pages secret delete SMALLEST_API_KEY --project-name vaani
  ```
  Then retry the latest deployment in the dashboard (Workers & Pages → vaani → Deployments → ⋯ → Retry deployment).
- **In Git.** Set `PAID_SPEECH_ENABLED = "false"` in `wrangler.toml`, then commit and push.

**Also revoke the key in the Smallest.ai console** if you suspect misuse.

### Roll back a bad release

Dashboard → Workers & Pages → **vaani** → **Deployments** → choose an earlier successful production deployment → **⋯ → Rollback to this deployment**. Rollback is instant.

To make it permanent, `git revert` the bad commit on `main` and push. Never force-push.

## Costs and plan

Everything runs on the **Cloudflare Free plan**:

- **Pages:** 500 builds per month, one build at a time, 20-minute build timeout.
- **Functions:** count toward the Workers allowance of 100,000 requests per day. Static assets are free.
- **Durable Objects:** SQLite-backed only. 100,000 requests per day and 5 GB of storage.

Exceeding a free limit makes requests fail. It does not cause charges.

The only paid exposure is **Smallest.ai usage**, which the ledger caps at about $0.25 per day and $0.90 in total.

## Local development (unchanged behaviour)

```bash
npm run dev           # Vite on :5173, no Functions → credential-free typing mode
npm run dev:quota     # terminal 1: ledger Worker + Durable Object on :8789 (local SQLite)
npm run dev:full      # terminal 2: build + `wrangler pages dev` on :8788 (reads wrangler.toml; .dev.vars overrides vars locally)
```

## Re-creating from scratch (reference)

1. **Log in with minimal scopes:**
   ```bash
   npx wrangler login --use-keyring --scopes account:read user:read workers:write workers_scripts:write pages:write workers_tail:read
   ```
2. **Create the `workers.dev` subdomain** by opening Workers & Pages in the dashboard once (required before the first Worker deploy). Then deploy the ledger:
   ```bash
   npx wrangler deploy -c workers/quota/wrangler.toml
   ```
3. **Authorise GitHub (dashboard, one time).** Workers & Pages → Create → Pages → Connect to Git → install the Cloudflare app on `SparshSunilNaik` for the Vaani repo.
4. **Create the Git-integrated project** (dashboard *Connect to Git*, or API `POST /accounts/{id}/pages/projects`):
   - name `vaani`
   - production branch `main`
   - build `npm run build`, output `dist`
   - preview deployments `none`

   **Do not use `wrangler pages project create`.** It makes a Direct Upload project, and those can never be converted to Git integration.
5. **Set the secrets** (above), then push to `main` or trigger a deployment.
