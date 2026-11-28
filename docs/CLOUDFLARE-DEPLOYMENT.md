# Deploying Vaani to Cloudflare Pages (future session)

Vaani is a static Vite build. It needs **no server, no Functions, no environment variables and no secrets**.

| Setting | Value |
|---|---|
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `/` (repository root) |
| Production branch | `main` |
| Node version | set `NODE_VERSION=22` (or newer) in Pages → Settings → Environment variables. The project was built and tested locally with Node 26. |
| Environment variables | none required |

## Steps (Git integration)

1. Open the Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Authorize GitHub and choose `SparshSunilNaik/Vaani`.
3. Production branch: `main`. Framework preset: **React (Vite)**. Build command `npm run build`. Output `dist`.
4. Add the environment variable `NODE_VERSION` = `22`.
5. Click **Save and Deploy**. The site will be served at `https://<project>.pages.dev`.
6. Smoke test:
   - Open the site in **desktop Chrome**.
   - Choose English, tick "Allow voice input", begin, and tap the mic. Chrome will ask for microphone permission; the site must be served over HTTPS, which `pages.dev` is.
   - Answer one question by voice, then complete the form and download the PDF.
7. Optional: run the browser suite against the deployment:
   `E2E_BASE_URL=https://<project>.pages.dev npx playwright test`

## Alternative: direct upload with Wrangler

```bash
npm ci && npm run build
npx wrangler pages deploy dist --project-name vaani --branch main
```

(This needs `wrangler login`. Do not commit any Cloudflare tokens.)

## Files already prepared

- `public/_headers`:
  - sets `Permissions-Policy: microphone=(self)`, which allows the microphone only on Vaani's own origin
  - sets `nosniff` and the referrer policy
  - caches `/assets/*` immutably for a long time
- No `_redirects` file is needed. The app has a single route (`/`), and its stages are in-app state, not URLs.
- The production code has no hard-coded `localhost` URLs. Fonts for the PDF load from `${import.meta.env.BASE_URL}fonts/`.

## If a server is ever needed

Optional future work would add an LLM interpreter or a cloud speech provider. It would go in `functions/api/*.ts` as a Cloudflare Pages Function, with keys set as **encrypted environment variables** in the Pages settings. Locally, keys would live in `.dev.vars`, which is git-ignored. The frontend would call `/api/...` with a relative URL, only after explicit user consent, and would keep the current on-device interpreter as the fallback. None of this exists today.
