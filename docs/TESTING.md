# Testing

All results below were produced on 28 Nov 2026 on macOS (Apple Silicon), Node 26.13, Google Chrome (stable) and Playwright 1.65 Chromium.

## 0. Release-candidate verification (v0.3.0-rc.1)

| Check | Command | Result |
|---|---|---|
| Type-check (app, Functions, quota Worker) and production build | `npm run build` | ✅ passes |
| Unit and Functions tests | `npm test` | ✅ **133 passed** (7 files) |
| Browser tests, production bundle, desktop and mobile | `npm run test:e2e` | ✅ **32 passed** (16 tests × 2 viewports), run 3 times in a row without flakes |
| Atomic quota under concurrency (real local Workers runtime) | `npm run test:quota` | ✅ 5/5 checks |
| Cloudflare-compatible runtime | `npm run dev:quota` + `npm run dev:full` (Wrangler Pages dev, Pages ↔ Durable Object binding `[connected]`) | ✅ config available; one real Lightning call through the ledger; lifetime-cap refusals in 1–5 ms with no upstream call |
| Live Pulse smoke test (real Chrome, physical microphone) | `CASES=en-family,kn-correction node scripts/real-speech-check.mjs --yes-spend` | ✅ both transcribed correctly, ~2 s each |
| Fresh clone → install → test → build | see the final section | ✅ |
| Human acceptance | `docs/ACCEPTANCE.md` | ⏳ **PENDING** (owner) |

## 1. Unit tests: `npm test` (Vitest)

| File | What it covers |
|---|---|
| `src/nlu/nlu.test.ts` | The number grammar in English, Hindi (Devanagari and romanised) and Kannada: lakh, crore, *dedh*, *saade*, ಒಂದೂವರೆ, fused Kannada compounds, Indic digits, ₹/Rs. Also spoken digit strings and years, and dates in three languages. Per-field extraction, including both code-mixed sentences from the brief. Ambiguity: small, monthly and conflicting amounts, phone length. Spoken email; districts across scripts; course and year; consent and negation. Regressions from real transcripts: cut-off names, sentence punctuation, a mid-sentence "?", "farm". |
| `src/domain/session.test.ts` | Form initialisation, explicit transitions, invalid events ignored, multi-field answers, provisional → confirmed, **a spoken correction changes only the named field**, **confirmed values are never silently overwritten**, clarification, repeat, skip rules, validation, Hindi and Kannada flows, the system-provenance declaration date, review readiness, the critical-field gate, the final-consent gate, corrections on the review screen. |
| `src/domain/hostel.test.ts` | The second form on the same engine: a multi-field answer, a choice field, Hindi input. |
| `src/speech/audio.test.ts` | WAV encoding, resampling, normalisation. End-pointer: a natural pause, a noisy room, noise spikes, reverb, no speech, the 30 s cap. |
| `src/speech/providers.test.ts` | **Smallest.ai is the only recogniser** (simulation only on request), and **no browser speech APIs remain in `src/`**. Pulse (server mocked): transcript, processing, every server error mapped (no fallback to another service), timeout, empty transcript, cancellation. Response validation. Lightning: failure reported so the reply stays as text with retry; availability per language; only static prompts cached; cancel stops overlapping playback; chunking. Secret isolation: the source and built bundle contain no key, provider host or `VITE_` secret; local secret files are git-ignored. |
| `functions/api/speech/speech.test.ts` | Pages Functions with `fetch` and the ledger mocked:<br>• Config hides secrets and reports each missing protection; **KV alone is refused unless explicitly opted in**.<br>• Access token, origin and enable flag are checked.<br>• Input is validated **before any paid call**.<br>• Routing: en → pre-recorded; kn → India-region WebSocket.<br>• Upstream auth failure → sanitised error and refund.<br>• 429 is retried once; a timeout is not retried; malformed upstream responses are rejected.<br>• Lifetime cap, per-client limit, and **fail closed when the ledger is unreachable**.<br>• KV opt-in path.<br>• TTS: fixed model and voice, bounds, empty audio. |
| `src/pdf/pdf.test.ts` | A valid one-page PDF, text-extracted with PDF.js, with every value, ₹, the declaration, the signature disclaimer and the sample banner. Missing fields are marked. Template identification. |

Offline evaluation: `npm run eval` (see `SPEECH-EVALUATION.md`).

## 2. Browser tests: `npm run test:e2e` (Playwright)

These run against the **production bundle** (`vite preview`, port 4317) on `desktop-chromium` (1440×900) and `mobile-chromium` (Pixel 7). Any console error or page error fails the test.

Two speech set-ups are used:

- `journey.spec.ts` uses the **simulated recogniser** (`?simulate=1`, labelled on screen) to inject transcripts. Everything after recognition is production code.
- `premium.spec.ts` mocks **Vaani's own `/api/speech/*`** at the network layer and uses **Chromium's fake microphone**. The real capture → WAV → upload path runs, with no credentials and no credits.

**Neither proves the physical microphone or the real provider.** Section 3 and the live smoke test do that.

| Test | Checks |
|---|---|
| Full scholarship journey | All questions; the multi-field answer; the Yes button; the spoken correction ₹80,000 → ₹90,000 with occupation untouched; 9-digit phone clarification; skip; declaration; review; final consent; a real PDF downloaded |
| Review gate | A typed edit of a critical field blocks Continue until it is confirmed individually |
| Kannada code-mixed | "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand" → ₹80,000, ರೈತ |
| Persistence | Reload keeps confirmed fields and the current question |
| Permission denied | Guidance shown; typing becomes prominent and works |
| **Credential-free** | No speech server → "Voice not set up" on the Language and Form steps; **no mic button**; the whole form, including a correction, completed by typing; **PDF downloaded** |
| Upload | A random PDF is rejected honestly; the blank template is recognised |
| Confirmation gate | Jumping to review early → "Still missing"; Continue disabled; no Generate button |
| Clear session | Removes every `vaani.*` key, including the access code; Resume disappears after reload |
| **Hostel form** | Completed by typing; the hostel PDF downloads |
| No provider choices; consent | No selectors shown; without consent the mic is hidden and **nothing is sent** to STT or TTS |
| Voice path | 16 kHz WAV (`RIFF`, `audio/wav`) uploaded with the access code; the form fills; replies requested as `{text, lang}` only; typing tucked behind "Type instead" |
| STT failure and retry | Timeout → explanation, typing prominent → **Try again** → succeeds |
| Quota / access code | Quota exhausted and a bad code are both explained (not retryable); the confirmed answers survive |
| TTS failure and retry | Reply shown as text with **Play again** → plays |
| No self-capture | Tapping the mic while Vaani speaks stops playback; late audio cannot take over; the answer is recorded |

## 3. Speech evaluation and real-microphone history

The sections below record **earlier versions** (v0.1–v0.2), when browser speech existed. They are kept as evidence for the provider decision.

### 3a. Real microphone verification (v0.1, browser speech)

`scripts/real-speech-check.mjs` (macOS) launches **Google Chrome**, opens Vaani, answers earlier questions by typing, then presses the **mic button** and plays the utterance **out loud through the speakers** with a macOS voice (Rishi en-IN, Lekha hi-IN, Soumya kn-IN). Chrome hears it through the **physical microphone** and transcribes it with its **real SpeechRecognition** service (Google, over the network). No transcript is injected.

Limitations of this method:

- The speaker is synthesised speech in a quiet room, not a human.
- Voices reading text in another script are unrealistic: Lekha reading English words, or Soumya reading Latin text.

Chrome's built-in fake-audio-file input was tried first. Chrome's recogniser did not pick it up ("no-speech"), so acoustic loopback is used instead.

Results (28 Nov 2026):

| Case | Spoken | Chrome transcript | Vaani outcome |
|---|---|---|---|
| en-name | "My name is Ananya Rao." | `my name is Ananya Rao` | ✅ Full name: Ananya Rao (provisional, read back) |
| en-family | "My father is a farmer, and our annual family income is eighty thousand." | `my father is a firm and our annual family income is 80000` | ✅ income ₹80,000. Occupation was **misheard by the recogniser** ("firm"), so Vaani confirmed only the income and asks for the occupation next. Nothing was invented. |
| en-correction | "Actually, change our annual income to ninety thousand." | `actually change our annual income to 90000` | ✅ "Updated. Annual family income is now ₹90,000, replacing ₹80,000. Is that correct?" |
| en-phone | "My mobile number is 98450, 12345." | `my mobile number is 98450 12345` | ✅ 98450 12345 |
| hi-family | "मेरे पापा किसान हैं, और सालाना आय अस्सी हज़ार रुपये है।" | `मेरे पापा की शान है और सालाना आय 80000 है` | ✅ income ₹80,000. "किसान" was misheard as "की शान", so occupation is asked again. |
| hi-mixed (Lekha voice reading English words) | "मेरे पापा farmer हैं, annual income अस्सी हज़ार।" | `मेरे पापा सोनम है एनुअल इनकम` | ❌ Recognition garbled: the voice mispronounced the English words. Vaani re-asked. |
| **kn-family** | "ನಮ್ಮ ತಂದೆ ರೈತರು, ವಾರ್ಷಿಕ ಆದಾಯ ಎಂಬತ್ತು ಸಾವಿರ ರೂಪಾಯಿ." | `ನಮ್ಮ ತಂದೆ ರೈತರು ವಾರ್ಷಿಕ ಆದಾಯ 80,000` | ✅ ಪೋಷಕರ ಉದ್ಯೋಗ: ರೈತ (ತಂದೆ) and ₹80,000, Kannada read-back |
| kn-mixed (Soumya reading Latin text) | "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand." | *(nothing)* | ❌ The voice does not pronounce Latin text, so nothing was heard. Not representative. |
| kn-name | "ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್." | `ನನ್ನ ಹೆಸರು` (name cut off) | 🐛 → fixed. Vaani had stored "ನನ್ನ ಹೆಸರು" as the name. It now rejects a framing phrase with no name and re-asks (regression test added). |

Follow-up runs in the same session:

| Case | Spoken | Chrome transcript | Vaani outcome |
|---|---|---|---|
| **kn-correction** | "ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ." | `ಆದಾಯವನ್ನು 90,000 ಕ್ಕೆ ಬದಲಾಯಿಸಿ` | ✅ "ಬದಲಾಯಿಸಿದೆ. ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ ಈಗ ₹90,000, ಮೊದಲು ₹80,000 ಇತ್ತು. ಇದು ಸರಿಯೇ?" |
| kn-loanwords | "ನಮ್ಮ ತಂದೆ ಫಾರ್ಮರ್, ಇಯರ್ಲಿ ಇನ್‌ಕಮ್ ಎಂಬತ್ತು ಸಾವಿರ." | `ನಮ್ಮ ತಂದೆ ಟೈಮರ್ ಲ್ಲಿ ಇನ್ಕಮ್ ಎಂಬತ್ತು ಸಾವಿರ` | ✅ income ₹80,000 ("ಫಾರ್ಮರ್" was misheard as "ಟೈಮರ್") |
| kn-name (retry) | "ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್." | `ನನ್ನ ಹೆಸರು ಅನನ್ಯ ರಾಜ್` | ✅ captured. The recogniser heard "Raj" for "Rao", and the read-back lets the user correct it. |
| hi-hinglish, hi-correction, hi-family (retries) | | *(no result, no error)* | ⚠️ Later Hindi runs returned nothing, although hi-family succeeded in the first run with the same code path. English and Kannada also degraded in later runs (e.g. `my name is am`). The most likely cause is acoustic: system output volume was 25% and it was left unchanged deliberately. **Hindi recognition is therefore verified once, not repeatedly.** |

**Bug found and fixed by these runs: truncated answers.** With `continuous = false`, Chrome ends recognition at the first short pause. That cut "ನನ್ನ ಹೆಸರು … ಅನನ್ಯಾ ರಾವ್" and "my name is … Ananya Rao" after the framing phrase. The recogniser now runs in continuous mode and Vaani ends the turn itself after 1.6 s of silence, after a 30 s cap, or when the user taps stop. Any trailing interim text is kept. Covered by `src/speech/recognizer.test.ts`. A follow-up run confirmed recognition continues past the pause (`ನನ್ನ ಹೆಸರು ಅನನ್ಯಾರಾ`).

**Safety change from the same investigation:** when the user interrupts Vaani mid-speech, recognition now starts 300 ms after `speechSynthesis.cancel()`, so the tail of a network voice is not captured.

### Manual microphone check (do this before recording the demo)

1. `npm run dev`, then open http://localhost:5173 in desktop Chrome.
2. Choose a language, tick **Allow voice input**, and Begin. Allow the microphone when Chrome asks.
3. Tap the mic. It turns green with rings, and "Listening…" is shown. Speak an answer and watch the live transcript.
4. Check that Vaani reads back the value, the paper form shows an amber "Needs your OK" chip, and "yes" turns it green.
5. Say "Actually, change our annual income to ninety thousand" and check the read-back mentions the old value.
6. Block the microphone in site settings, tap the mic, and check the permission message appears.

### 3b. Smallest.ai live testing (v0.2, paid, opt-in)

These ran against `npm run dev:full` (Wrangler Pages dev with local KV), using the owner's key in `.dev.vars`.

- **Pulse STT:**
  - 18-utterance corpus, clean files. Median server round trip 405 ms.
  - Kannada over the India-region WebSocket worked from the Workers runtime (`workerd`).
- **Lightning v3.1 Pro TTS:** 6 prompts (2 per language), about 1.0–1.6 s per reply. A round trip through Pulse recovered 6/6 keyword pairs, including ₹80,000 in all three languages.
- **Acoustic head-to-head, browser vs Pulse:** see `docs/SPEECH-EVALUATION.md`.
- **In-app Lightning playback in real Chrome:** en and kn, `audio/mpeg`, `no-store`, no fallback. Re-verified after adding chunking.
- **Server rejection paths:** verified with curl against the live local server, with no paid calls: no/wrong token, bad language, non-WAV, 8 kHz WAV, too short, 31 s, cross-origin, GET, text > 400, bad JSON.
- **Spend:** estimated **$0.046** in total (`docs/USAGE-LEDGER.md`).

### Bugs found by live and acoustic testing (all fixed, with regression tests)

1. Recognisers add sentence punctuation. "My name is Ananya Rao." was stored with a trailing full stop, and Pulse's "ನನ್ನ ಹೆಸರು? ಅನನ್ಯ ರಾವ್" defeated the framing-phrase stripper.
2. "farm" / "फार्म" for "farmer" (both Chrome and Pulse) added as surface forms. Values are still read back for confirmation.
3. **Voice-activity detection** for premium capture. The first design never ended the turn in a real room:
   - 128-sample frames were too spiky to judge energy.
   - Auto-gain boosted room noise during silence.
   - The noise floor only learned during frames already classified as silence.

   Rebuilt with:
   - 30 ms windows
   - two-window hysteresis
   - a calibrated, minimum-tracking floor
   - a threshold relative to the speaker's own level
   - auto-gain off, with peak normalisation before upload

   End of speech → transcript went from "never / 7.7 s" to about 2 s in the same room.
4. Browser end-of-turn timer raised from 1.6 s to 2.5 s after the comparison showed Chrome truncating far-field speech. Both settings are reported.
5. TTS replies are chunked at sentence boundaries (≤ 240 characters, keeping closing quotes) so long turns never exceed the server limit.

## 4. Other checks

- `npm run build` passes: it type-checks the app, the Functions (`tsc -b`) and the quota Worker (`wrangler types`), then builds the Vite production bundle.
- Production bundle served locally with `vite preview` and tested by the whole e2e suite.
- Layout checked by screenshots at 1440×900 and Pixel 7 (412×915) for every stage, with voice and without credentials. See `docs/screenshots/`.
- Accessibility (manual review):
  - visible focus ring (3 px jade)
  - all controls are native buttons, inputs and labels
  - `aria-live` on Vaani's prompt and the mic state
  - `role="log"` on the transcript, `role="radiogroup"` on the choices, `aria-pressed` on the mic
  - `prefers-reduced-motion` disables animation
  - body text 17 px; ink #1b2420 on paper #f6f2ea gives about 14:1 contrast; secondary text #5c6760 gives about 5.2:1
  - Kannada and Devanagari use Noto Sans with taller line-height

## 5. Known issues / not tested

- **Human acceptance testing is pending** (`docs/ACCEPTANCE.md`). No real person's speech has been measured yet. All acoustic tests used synthesised voices.
- Audio capture is verified in Chrome (real and headless) only. Safari, Firefox, Edge and real Android or iOS devices are **not tested**. Mobile was tested by viewport emulation.
- Kannada transcription depends on Smallest.ai's India-region streaming endpoint.
- The Durable Object ledger is verified locally (workerd), **not yet in a Cloudflare deployment**.
- The per-client limit uses a hashed IP, which is a weak per-person signal. The global caps are the real spending bound.
- The interpreter's vocabulary is bounded (see README → Known limitations).
