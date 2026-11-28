# Vaani — every document should be a conversation

**Vaani** (वाणी · ವಾಣಿ, "voice") helps people complete complicated Indian application forms by **speaking naturally in Kannada, Hindi or English**, including mixed-language answers. It:

- asks one question at a time
- understands answers like *"ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand"*
- reads back what it heard and asks you to confirm
- accepts spoken corrections (*"actually, change our income to ninety thousand"*)
- asks instead of guessing when something is ambiguous
- produces a completed PDF **only after you confirm the important values**

> Built solo for **Scaler × Wispr Flow — "India Runs on Voice"** (Round 2). It uses **fictional sample forms**. Nothing is submitted anywhere.
>
> **Release candidate `v0.3.0-rc.1` — feature-frozen.** See [CHANGELOG](CHANGELOG.md) and [acceptance checklist](docs/ACCEPTANCE.md).
>
> **Live:** **https://vaani-2gz.pages.dev** (Cloudflare Pages).
> - Typing mode works for everyone.
> - Voice (Smallest.ai) needs only the "Allow voice" consent. There is no access code (owner decision for the demo); spending is strictly capped by the atomic ledger.
>
> Details: [deployment](docs/CLOUDFLARE-DEPLOYMENT.md).

![Conversation screen](docs/screenshots/conversation-desktop.png)

## What it does

| | |
|---|---|
| **Languages** | English, Hindi, Kannada, plus mixed speech (Kannada/Hindi with English words, romanised Hindi) |
| **Documents** | Two fictional sample templates:<br>• *Vidya Merit-cum-Means Scholarship* (12 fields, primary)<br>• *Student Hostel Accommodation Request* (8 fields)<br>Uploading the blank sample PDF is recognised by its embedded template ID. Other documents are **not** interpreted. |
| **Speech** | **Smallest.ai** only:<br>• **Pulse** for speech-to-text. English and Hindi use the pre-recorded endpoint. Kannada uses the India-region streaming endpoint, because pre-recorded Pulse has no Kannada.<br>• **Lightning v3.1 Pro** for Vaani's voice: `meher` for English and Hindi, `deepashri` for Kannada.<br>No browser-native speech is used. |
| **Understanding** | Deterministic, rule-based interpreter (no LLM). It covers numbers (lakh/hazaar/ಸಾವಿರ), dates, phone digits, occupations, courses, districts, yes/no, corrections, repeat and skip. Ambiguity triggers a question. |
| **Safety** | Answers are provisional until confirmed. Critical values (name, date of birth, income, mobile, declaration) must be confirmed one by one. A confirmed value is never silently overwritten. Every value shows where it came from. The PDF is generated only after a final explicit approval and contains no signature. |
| **Output** | Real PDF: embedded Noto Sans (₹), Kannada/Devanagari names shaped correctly, missing fields marked |
| **Persistence** | Progress is kept in this browser (localStorage). **Clear session** removes answers, settings and the access code. |

## Run it

### Without any credentials (works out of the box)

```bash
git clone https://github.com/SparshSunilNaik/Vaani.git && cd Vaani
npm install
npm run dev          # http://localhost:5173
```

With no speech service configured, Vaani says so clearly. The microphone is not shown, and you complete the whole form by **typing**: same questions, corrections, review, confirmation and PDF. Nothing pretends to be voice.

### With voice (Smallest.ai), locally

```bash
cp .dev.vars.example .dev.vars    # git-ignored: fill in SMALLEST_API_KEY, VAANI_ACCESS_TOKEN (≥ 8 chars), PAID_SPEECH_ENABLED=true
npm run dev:quota                 # terminal 1: atomic spend ledger (Durable Object) on :8789
npm run dev:full                  # terminal 2: build + Pages Functions on http://localhost:8788
```

On the **Form** step, tick **Allow voice** (consent to send audio to Smallest.ai) and enter the access code. Use desktop Chrome, Edge or Safari. The microphone needs `localhost` or HTTPS.

### Tests

```bash
npm test                 # unit + Pages Functions tests (Vitest; providers mocked)
npm run test:e2e         # browser tests on the production bundle, desktop + mobile (speech API mocked)
npm run test:quota       # atomic-quota concurrency check (needs `npm run dev:quota -- --var QUOTA_TEST_ROUTES:true`)
npm run eval             # re-score recorded speech transcripts with the real dialogue engine (offline)
# Paid and opt-in only (logged in docs/USAGE-LEDGER.md):
node scripts/smallest-live-check.mjs --yes-spend
node scripts/real-speech-check.mjs --yes-spend          # macOS: speech played aloud → physical mic → Pulse
```

## How it works

```
mic (tap) → local end-pointing (VAD) → 16 kHz WAV ─► /api/speech/stt ─► Smallest.ai Pulse ─► transcript
transcript → deterministic interpreter → state machine (provisional → confirmed) → review → confirmation → PDF
reply text ─► /api/speech/tts ─► Lightning v3.1 Pro ─► one audio clip at a time (mic never records during playback)
```

- **Static SPA** (React 19, TypeScript, Vite, Tailwind v4) plus three **Cloudflare Pages Functions** that hold the API key.
- A tiny separate **Worker hosts a Durable Object** that atomically enforces daily, lifetime and per-client spend limits.
- If transcription fails, your progress is kept and Vaani offers **Try again** or typing. If a spoken reply fails, the reply stays on screen as text with **Play again**.

Details: [Architecture](docs/ARCHITECTURE.md).

## Privacy and cost controls

- Answers stay **in this browser**. Vaani never stores audio. Personal read-back audio is never cached.
- Voice is **opt-in**. Your recorded answer and Vaani's replies (which can repeat your answers) go through Vaani's server to **Smallest.ai**, a third-party speech service.
- **The API key lives only on the server** (Cloudflare encrypted secret or the git-ignored `.dev.vars`). It never reaches the browser bundle.
- Paid speech requires the enable flag, the key and the **atomic Durable Object ledger**. An access code is optional: it is off in the live demo (`VOICE_ACCESS=open`), and open mode is only allowed with the atomic ledger. Daily, lifetime and per-client caps are checked *before* each paid call, and the server fails closed if the ledger is unreachable.
- Voice is open on the live demo (owner decision). Worst-case spend through Vaani is bounded by the caps. See [deployment](docs/CLOUDFLARE-DEPLOYMENT.md).

## Speech evidence (indicative)

Measured on 28 Nov 2026 with synthetic speakers (macOS voices), a real microphone, one room and 18 utterances. This is not a benchmark. See [evaluation](docs/SPEECH-EVALUATION.md).

| | Chrome built-in (removed in v0.3) | Smallest.ai Pulse |
|---|---|---|
| Fields correct (en / hi / kn) | 6/8 · 3/8 · 3/8 | 7/8 · 6/8 · 5/8 |
| Critical numbers (income, phone, DOB) | 8/15 | 14/15 |
| Spoken corrections | 1/3 | 3/3 |
| Median end of speech → transcript | 3.9 s | 2.0 s |

**Human testing:** pending. The owner's acceptance run is tracked in [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md).

## Known limitations

- The interpreter is rule-based and bounded to the two sample forms' vocabulary. Unusual phrasing leads to a re-ask, not a guess.
- Voice needs network access and Smallest.ai availability. **Kannada transcription depends on Smallest.ai's India region.**
- Recognition accuracy has been measured only with synthetic voices.
- Names spoken in Kannada or Hindi stay in that script (no transliteration). In the PDF they are rendered as images.
- Only Vaani's own sample templates are supported.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Speech evaluation](docs/SPEECH-EVALUATION.md) · [Usage ledger](docs/USAGE-LEDGER.md) · [Acceptance](docs/ACCEPTANCE.md) · [Cloudflare deployment](docs/CLOUDFLARE-DEPLOYMENT.md) · [Hackathon](docs/HACKATHON.md) · [Demo script](docs/DEMO-SCRIPT.md) · [Changelog](CHANGELOG.md)

Fonts: Noto Sans, Fraunces, Public Sans, Noto Sans Kannada and Noto Sans Devanagari, all under the SIL Open Font License.
