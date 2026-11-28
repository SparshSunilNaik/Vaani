# Vaani — Architecture

Vaani is a **static single-page app** (React 19 + TypeScript + Vite + Tailwind CSS v4) plus three small **Cloudflare Pages Functions** for speech, and a tiny **Worker hosting a Durable Object** for atomic spend limits. Interpretation, validation and PDF generation all run in the browser. The server parts exist only to keep the Smallest.ai key secret and to bound spending.

## Layers

```
src/
├── domain/          Pure, deterministic core (no DOM, no I/O)
│   ├── types.ts         FieldDef / FieldState / FormDef / Provenance
│   ├── forms/           Form schemas: scholarship.ts (primary), hostel.ts (secondary)
│   ├── session.ts       Session + stage state machine + reducer
│   ├── dialogue.ts      Interview engine: interpret → update → validate → reply
│   ├── validation.ts    Per-type validation + localized error text
│   ├── messages.ts      Trilingual reply templates (en / hi / kn)
│   └── format.ts        Display formatting (₹, dates, ordinals, localized occupations)
├── nlu/             Bounded multilingual interpreter (no ML, no network)
│   ├── normalize.ts     Indic digits, nukta/chandrabindu, ₹/Rs, digit grouping, tokenising
│   ├── numbers.ts       Number grammar: English, Hindi (Devanagari + romanised), Kannada (incl. fused compounds), lakh/crore, dedh/saade/ಒಂದೂವರೆ
│   ├── dates.ts         Spoken/typed dates in three languages, day-first numeric
│   ├── lexicon.ts       Concepts: occupations, relations, courses, districts, intent cues
│   └── extract.ts       Typed extractors that return a value OR a clarification request
├── speech/          Speech providers behind interfaces
│   ├── recognizer.ts    Recognizer interface; SimulatedRecognizer (automated tests only, labelled in the UI)
│   ├── pulseRecognizer.ts  Smallest.ai Pulse via /api/speech/stt
│   ├── audio.ts         Mic capture (AudioWorklet), windowed energy VAD/end-pointer, WAV encoder
│   ├── tts.ts           LightningTTS: sentence chunking, one clip at a time, static-prompt-only cache
│   ├── serverApi.ts     Client for Vaani's own /api/speech/* (timeouts, response validation)
functions/           Cloudflare Pages Functions (server side; holds the API key)
├── api/speech/config.ts   GET: availability + fixed models/voices (no secrets)
├── api/speech/stt.ts      POST WAV → Pulse (en/hi pre-recorded, kn India-region streaming)
├── api/speech/tts.ts      POST {text, lang} → Lightning v3.1 Pro MP3
└── _lib/                  guard (enable flag + access token + origin + ledger), quota (DO ledger; KV opt-in), wav validation, smallest client
workers/quota/       Separate Worker: QuotaLedger Durable Object (SQLite, atomic transactionSync reservations)
├── pdf/
│   ├── buildPdf.ts      pdf-lib template renderer + template identification
│   └── browser.ts       Font loading, canvas shaping for Indic text, download
├── ui/              Hooks, shared components, UI strings
└── screens/         Home, Language, Document, Conversation, Review, Confirmation/Complete
```

## Stage state machine

`src/domain/session.ts` holds an explicit transition table. `reduce(session, event)` is pure: time is passed in on each event and there are no side effects. An event that is invalid for the current stage returns the session unchanged.

```
start ──► language ──► document ──► interview ──► review ──► confirmation ──► export
  ▲          │            │             ▲  │         │  ▲          │             │
  └──────────┘            └─────────────┘  └─────────┘  └──────────┘             │
  └───────────────────────────────────────────────────────────────────────────────┘ (RESET / new)
```

| Guard | Rule |
|---|---|
| `review → confirmation` | every required field has a value, nothing is invalid, **every filled field is `confirmed`** |
| `confirmation → export` | the applicant ticks the final consent box |
| `CONFIRM_ALL_NONCRITICAL` | never confirms a `critical` field (name, DOB, income, mobile, declaration) |

Field statuses are `unanswered`, `provisional`, `confirmed` and `needs_clarification`. The UI also shows `skipped` for optional fields the user skipped.

Each field value carries **provenance**:

- `speech` or `typed`: the exact utterance.
- `manual_edit`: changed in the review screen.
- `system`: currently only the declaration date. It records the note "set to today's date when the applicant agreed".

## Voice pipeline

```
[Mic button] → capture + end-pointing → /api/speech/stt → Smallest.ai Pulse → transcript
      → reduce(UTTERANCE) → dialogue.interpret() → extractors → setFieldValue → validate
      → reply appended to transcript → useVoice.speak() → (optional hands-free listen)
```

- The microphone opens **only** when the user taps it. The opt-in "listen automatically" setting starts listening after Vaani finishes speaking, and the listening state is always shown.
- Recognition is **aborted before Vaani speaks**. Tapping the mic during speech cancels the speech first, then listens (interruption). This stops Vaani's own voice being heard as an answer.
- Recognizer errors map to explicit states: permission denied, no microphone, no speech, network, timeout, service unavailable, quota exhausted, access denied, unsupported, failed. Retryable errors offer **Try again**. Typing is always available: tucked behind "Type instead" while voice works, and prominent otherwise.

### Dialogue rules (`dialogue.ts`)

1. One utterance is interpreted against the **expected fields** of the current question. Fields whose cue words appear ("income", "ಆದಾಯ", "आय") are also considered, so a single answer can fill several fields.
2. New values are **provisional**, and Vaani reads them back ("I've noted … Is that correct?"). "Yes" confirms them. Saying a new value instead of "yes" is treated as a correction.
3. A **correction** ("actually, change our annual income to ninety thousand", "ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ") changes only the named field. Vaani keeps the previous value, reads back "replacing ₹80,000" and asks for reconfirmation, then returns to the question it was on.
4. A **confirmed field is never silently overwritten**. A conflicting value given without a correction cue triggers a clarification question ("Income is already confirmed as ₹80,000. Change it to ₹90,000?").
5. **Ambiguity produces a question, not a guess**:
   - an amount under ₹1,000 ("eighty")
   - a monthly amount (offers ×12)
   - two different amounts
   - a phone number with the wrong number of digits
   - a date missing its year
   - "fifth semester" (offers 3rd year)
   - "final year"
   - a low-confidence free-text district or course
6. Commands: repeat, skip (optional fields only), review. After two failures to understand, Vaani suggests typing.

### Why a deterministic interpreter (and its limits)

No AI credentials are available, and the hackathon needs a demo that works reliably. So interpretation is a carefully bounded rule system: lexicons, a number/date grammar and typed extractors, with clarification whenever input is ambiguous. It is **not** general language understanding. It covers the scholarship and hostel forms' vocabulary and fails safely on anything else by re-asking.

The `extractField(field, text, ctx)` boundary is where an LLM interpreter could plug in later. That would run behind a Cloudflare Pages Function, use structured outputs and schema validation, ask the user for consent before sending text, and fall back to the deterministic interpreter. This is not implemented.

## Premium speech (Smallest.ai)

```
mic → AudioWorklet → 30 ms windows → end-pointer (calibrated noise floor, 2-window hysteresis,
      relative-to-speaker threshold, 1.6 s end silence, 30 s cap; auto-gain off) → peak-normalised 16 kHz WAV
    → POST /api/speech/stt (x-vaani-access) → guard → WAV header validation → atomic Durable Object reservation
    → Pulse (en/hi: POST /waves/v1/stt/?model=pulse; kn: wss api.india.smallest.ai/waves/v1/stt/live)
    → { text } → deterministic dialogue engine (also used for typed answers)
reply text → chunk ≤ 240 chars → POST /api/speech/tts → Lightning v3.1 Pro (voice fixed per language) → MP3 → <audio>
```

- **Single provider, three voice modes**: `ready` (server configured and user consented), `no-consent` (mic hidden, explanation shown) and `unavailable` (no speech server, e.g. a credential-free clone: mic hidden, typing prominent). There is no fallback to browser speech.
- **Failures**:
  - Session state is never touched by a failed request.
  - If a TTS reply fails, its text stays on screen with **Play again**.

## Spending ledger (Durable Object)

```
Pages Function ── env.VAANI_QUOTA_DO.get(idFromName('global')).fetch('/reserve') ──► QuotaLedger (workers/quota)
                                                                                     transactionSync {
                                                                                       read day / lifetime / client count
                                                                                       refuse if any cap would be exceeded
                                                                                       write new totals
                                                                                     }  ← atomic: no await inside
```

- Reservations use the worst-case estimated cost from published prices.
- The reservation is refunded only when the provider rejected the call without billing (auth or rate-limit errors).
- If the ledger is unreachable, the function **fails closed** (no paid call).
- `scripts/quota-concurrency-check.mjs` shows exact enforcement under 200 concurrent requests in the local Workers runtime.
- **Echo/overlap**:
  - Recognition is aborted before any playback.
  - One audio element at a time; interrupting cancels playback.
  - The mic starts 300 ms after cancelling speech.
  - Echo cancellation is on.

## PDF

`buildPdf.ts` draws a controlled A4 template with pdf-lib:

- Text uses embedded **Noto Sans TTF**, subsetted. It includes ₹, so values remain real, selectable text.
- **Kannada or Devanagari values** (for example a name spoken in Kannada) are shaped by the browser on a canvas and embedded as an image, because pdf-lib does no complex-script shaping. The trade-off is that this text is not selectable.
- Missing values print as "Not provided (required)".
- The PDF carries a "SAMPLE FORM, not an official document" band.
- The declaration line states it was agreed through Vaani on a given date.
- The signature box is left empty with the note "To be signed by hand. Vaani does not create signatures."
- The PDF keyword `vaani-template:<form-id>:v<version>` lets an uploaded blank template be recognised. Recognition is **by identifier only**. Arbitrary documents are not interpreted.

## Persistence and privacy

- `localStorage['vaani.session.v1']` holds the session: field values, transcript text and status. `vaani.settings.v1` holds the settings: voice consent, voice replies and hands-free. "Clear session" deletes both.
- Audio is held in memory for one request and is never stored. With consent, the recorded answer and reply text pass through the Pages Functions to Smallest.ai. Responses are `no-store`, and only non-personal prompts are cached (in memory).
- Without premium speech, nothing is sent to Vaani's server. With it, audio and reply text pass through the Pages Functions to Smallest.ai and are not stored.
