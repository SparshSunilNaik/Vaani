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
| AI/LLM interpretation | ❌ Not used. A deterministic, bounded interpreter instead (see below). |
| Deployment | Not yet. Ready for Cloudflare Pages ([guide](docs/CLOUDFLARE-DEPLOYMENT.md)). |

## Run locally

```bash
git clone https://github.com/SparshSunilNaik/Vaani.git
cd Vaani
npm install
npm run dev            # http://localhost:5173 — open in desktop Chrome for voice
```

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
node scripts/real-speech-check.mjs         # macOS only: plays speech aloud, real Chrome + real mic (needs `npm run dev`)
```

**Browser:** use **Chrome or Edge** on desktop or Android for voice input. Safari has prefixed recognition, which is not verified here. Firefox desktop 160+ has on-device recognition, also not verified. Without speech recognition, the app works fully by typing.

## How it works (short)

- **Static SPA** (React 19, TypeScript, Vite, Tailwind v4). No backend, no API keys.
- **Speech in:** the Web Speech API behind a `Recognizer` interface. The mic opens only when you tap it. Recognition is stopped while Vaani speaks, so it never hears itself.
- **Understanding:** a bounded multilingual interpreter in `src/nlu`. It does Indic digit and script normalisation, and has a number grammar for English, Hindi and Kannada (lakh/crore, *dedh*, *saade*, ಒಂದೂವರೆ, fused Kannada compounds). It also parses dates in three languages, matches occupation/course/district lexicons, and detects intents (yes/no/correction/repeat/skip). Each extractor returns a value **or a clarification request**.
- **Dialogue + state:** a pure, explicit state machine (`start → language → document → interview → review → confirmation → export`) with guarded transitions and per-field status (`unanswered`, `provisional`, `confirmed`, `needs_clarification`) and provenance.
- **Speech out:** `speechSynthesis` with per-language voice selection. If no voice exists for the language, Vaani says so and shows text.
- **PDF:** pdf-lib draws a controlled template.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Voice support (tested on macOS, Google Chrome 158.0.8127.38, 28 Nov 2026)

See [docs/TESTING.md](docs/TESTING.md#real-microphone-verification) for the transcripts.

| Language | Speech recognition (Chrome, cloud) | Spoken replies |
|---|---|---|
| English (en-IN) | ✅ verified with the physical mic (name, family, correction, phone) | ✅ any English voice |
| Hindi (hi-IN) | ✅ verified with the physical mic, but **only 1 of 4 acoustic runs** returned a transcript (likely test acoustics; re-check with a human speaker) | ✅ Chrome "Google हिन्दी" / macOS Lekha |
| Kannada (kn-IN) | ✅ verified with the physical mic (family, **spoken correction**, name, loanwords) | ⚠️ only if a Kannada voice is installed (macOS **Soumya**, Edge online voices). Chrome alone has none, and then Vaani shows text only. |

## Privacy

- Answers and the transcript are stored **only in this browser's localStorage**. "Clear session" deletes them.
- Vaani **never records or stores audio**.
- **Speech recognition is performed by the browser vendor's service.** In Chrome, audio is sent to Google. Vaani asks for explicit consent before enabling the mic, and you can type instead.
- There is no Vaani server, so no answers leave the device through Vaani.

## Known limitations

- The interpreter is rule-based and bounded to the two sample forms' vocabulary. Unusual phrasing leads to a re-ask, not a wrong guess, but it is not general language understanding.
- Names and institutions spoken in Kannada or Hindi are stored in that script. Vaani does not transliterate them. In the PDF they are rendered as images.
- Recognition quality, especially for Kannada and code-mixed speech, depends on Google's recogniser and on the microphone.
- Only Vaani's own sample templates can be uploaded and recognised.
- Kannada speech output depends on an installed voice.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Hackathon mapping](docs/HACKATHON.md) · [Cloudflare deployment](docs/CLOUDFLARE-DEPLOYMENT.md) · [Demo script](docs/DEMO-SCRIPT.md)

Fonts: Noto Sans (PDF), Fraunces, Public Sans, Noto Sans Kannada and Noto Sans Devanagari, all under the SIL Open Font License.
