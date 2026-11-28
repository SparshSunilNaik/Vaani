# Vaani — every document should be a conversation

**Vaani** (वाणी · ವಾಣಿ, "voice") helps people complete complicated Indian application forms by **speaking naturally in Kannada, Hindi or English**, including mixed-language answers. It:

- asks one question at a time
- understands answers like *"ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand"*
- confirms what it heard
- accepts spoken corrections (*"actually, change our income to ninety thousand"*)
- asks instead of guessing when something is ambiguous
- produces a completed PDF **only after you confirm the important values**

> Built solo for **Scaler × Wispr Flow — "India Runs on Voice"** (Round 2). It uses a **fictional sample scholarship form**. Nothing is submitted anywhere.

![Conversation screen](docs/screenshots/conversation-desktop.png)

## What works today

| Capability | Status |
|---|---|
| Full scholarship application by voice (12 fields), end to end to PDF | ✅ |
| Real microphone + browser speech recognition (Chrome, en-IN / hi-IN / kn-IN) | ✅ verified (Hindi less consistently) (see [TESTING](docs/TESTING.md#real-microphone-verification)) |
| One answer → several fields ("father is a farmer, income eighty thousand") | ✅ |
| Spoken corrections that change only the named field, with read-back of the old value | ✅ |
| Clarification instead of guessing: "eighty" → ₹80,000?, monthly → ×12?, 9-digit phone, missing year, "final year", "5th semester" | ✅ |
| Confirmed values never silently overwritten; critical values must be confirmed one by one | ✅ |
| Kannada / Hindi / English prompts, spoken replies when a voice is installed | ✅ (Kannada speech output depends on the device; see below) |
| Code-mixed input: Kannada/Hindi + English, romanised Hindi, Indic digits, lakh/hazaar/ಸಾವಿರ | ✅ (bounded vocabulary) |
| Review screen with provenance ("From what you said: …"), typed edits, voice corrections | ✅ |
| Downloadable PDF (embedded Noto Sans, ₹, Kannada/Devanagari values via canvas shaping, no fabricated signature) | ✅ |
| Progress saved in this browser, "Clear session" | ✅ |
| Second form (student hostel request) on the same engine | ✅ |
| Upload: recognises Vaani's own sample PDF by its embedded template ID | ✅ (narrow by design) |
| Understanding arbitrary uploaded PDFs/images | ❌ Not supported. Shown honestly in the UI. |
| **Optional premium speech: Smallest.ai Pulse (STT) + Lightning v3.1 Pro (TTS)** via Cloudflare Pages Functions | ✅ Live-tested locally. Off by default, consent-gated, access-code protected, budget-capped. See [evaluation](docs/SPEECH-EVALUATION.md). |
| AI/LLM interpretation | ❌ Not used. A deterministic, bounded interpreter instead (see below). |
| Deployment | Not yet. Ready for Cloudflare Pages with Functions ([guide](docs/CLOUDFLARE-DEPLOYMENT.md)). |

## Run locally

```bash
git clone https://github.com/SparshSunilNaik/Vaani.git
cd Vaani
npm install
npm run dev            # http://localhost:5173 — open in desktop Chrome for voice
```

With the optional Smallest.ai speech (Pages Functions, local KV quota):

```bash
cp .dev.vars.example .dev.vars   # add SMALLEST_API_KEY + VAANI_ACCESS_TOKEN, set PAID_SPEECH_ENABLED=true (git-ignored)
npm run dev:full                 # build + wrangler pages dev → http://localhost:8788
```

Then, on the Form step, pick **Smallest.ai Pulse** and/or **Lightning**, tick the Smallest.ai consent box, and enter the access code.

Production build and preview:

```bash
npm run build          # type-check + bundle to dist/
npx vite preview       # serves dist/ (default http://localhost:4173)
```

Tests:

```bash
npm test                                   # unit tests (Vitest)
npx playwright install chromium            # first time only
npm run test:e2e                           # browser tests on the production bundle, desktop + mobile
npm run eval                               # score recorded transcripts with the real dialogue engine (offline)
# Paid, opt-in (needs npm run dev:full; every call is logged in docs/USAGE-LEDGER.md):
node scripts/smallest-live-check.mjs --yes-spend                             # Pulse on clean audio + Lightning round trips
PROVIDERS=browser,pulse node scripts/real-speech-check.mjs --yes-spend       # macOS: speech played aloud → real mic, both providers
```

**Browser:** use **Chrome or Edge** on desktop or Android for voice input. Safari has prefixed recognition, which is not verified here. Firefox desktop 160+ has on-device recognition, also not verified. Without speech recognition, the app works fully by typing.

## How it works (short)

- **Static SPA** (React 19, TypeScript, Vite, Tailwind v4). No backend, no API keys.
- **Speech in:** a `Recognizer` interface with two providers:
  - **browser** (Web Speech API, the default and credential-free)
  - **Smallest.ai Pulse**: local voice-activity end-pointing, a 16 kHz WAV upload to `/api/speech/stt`, then Pulse. English and Hindi use pre-recorded `pulse`; Kannada uses the India-region streaming endpoint, because pre-recorded Pulse has no Kannada.

  The mic opens only when you tap it. Recognition stops while Vaani speaks, so it never hears itself. A failing premium provider never silently hands your audio to a different service.
- **Speech out:** browser `speechSynthesis`, or **Smallest.ai Lightning v3.1 Pro** (`meher` for en/hi, `deepashri` for kn). Only static prompts are cached, in memory. A failed premium reply falls back to the device voice and says so.
- **Understanding:** a bounded multilingual interpreter in `src/nlu`. It does Indic digit and script normalisation, and has a number grammar for English, Hindi and Kannada (lakh/crore, *dedh*, *saade*, ಒಂದೂವರೆ, fused Kannada compounds). It also parses dates in three languages, matches occupation/course/district lexicons, and detects intents (yes/no/correction/repeat/skip). Each extractor returns a value **or a clarification request**.
- **Dialogue + state:** a pure, explicit state machine (`start → language → document → interview → review → confirmation → export`) with guarded transitions and per-field status (`unanswered`, `provisional`, `confirmed`, `needs_clarification`) and provenance.
- **PDF:** pdf-lib draws a controlled template.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Voice support (tested on macOS, Google Chrome 158.0.8127.38, 28 Nov 2026)

See [docs/TESTING.md](docs/TESTING.md#real-microphone-verification) for the transcripts.

| Language | Speech recognition (Chrome, cloud) | Spoken replies |
|---|---|---|
| English (en-IN) | ✅ verified with the physical mic (name, family, correction, phone) | ✅ any English voice |
| Hindi (hi-IN) | ✅ verified with the physical mic, but **only 1 of 4 acoustic runs** returned a transcript (likely test acoustics; re-check with a human speaker) | ✅ Chrome "Google हिन्दी" / macOS Lekha |
| Kannada (kn-IN) | ✅ verified with the physical mic (family, **spoken correction**, name, loanwords) | ⚠️ only if a Kannada voice is installed (macOS **Soumya**, Edge online voices). Chrome alone has none, and then Vaani shows text only. |

## Speech providers compared (synthetic speakers, real microphone, 18 utterances)

| | Browser (Chrome) | Smallest.ai Pulse |
|---|---|---|
| Fields correct (en / hi / kn) | 6/8 · 3/8 · 3/8 | 7/8 · 6/8 · 5/8 |
| Critical numbers (income, phone, DOB) | 8/14 | 14/15 |
| Spoken corrections | 1/3 | 3/3 |
| Median end of speech → transcript | 3.9 s | 2.0 s |
| Kannada spoken replies | only if the OS has a Kannada voice | Lightning `deepashri` |
| Cost / setup | free, none | paid, needs Functions and a key |

These are indicative, not a benchmark. Method and caveats are in [docs/SPEECH-EVALUATION.md](docs/SPEECH-EVALUATION.md). Live testing cost an estimated **$0.05** ([ledger](docs/USAGE-LEDGER.md)).

## Privacy

- Answers and the transcript are stored **only in this browser's localStorage**. "Clear session" deletes them.
- Vaani **never records or stores audio**.
- **Browser speech** is performed by the browser vendor's service; in Chrome, audio goes to Google. Vaani asks for consent first, and you can type instead.
- **Optional Smallest.ai speech** sends your recorded answer, and Vaani's spoken replies (which can contain your answers), through Vaani's server to Smallest.ai. It needs a **separate consent** and an access code. Audio is held in memory for one request only. Responses are `no-store`, and only non-personal prompts are cached.
- Without the premium option, no answers leave the device through Vaani.

## Known limitations

- The interpreter is rule-based and bounded to the two sample forms' vocabulary. Unusual phrasing leads to a re-ask, not a wrong guess, but it is not general language understanding.
- Names and institutions spoken in Kannada or Hindi are stored in that script. Vaani does not transliterate them. In the PDF they are rendered as images.
- Recognition quality, especially for Kannada and code-mixed speech, depends on Google's recogniser and on the microphone.
- Only Vaani's own sample templates can be uploaded and recognised.
- Kannada speech output depends on an installed voice.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Hackathon mapping](docs/HACKATHON.md) · [Cloudflare deployment](docs/CLOUDFLARE-DEPLOYMENT.md) · [Demo script](docs/DEMO-SCRIPT.md)

Fonts: Noto Sans (PDF), Fraunces, Public Sans, Noto Sans Kannada and Noto Sans Devanagari, all under the SIL Open Font License.
