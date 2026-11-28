# Testing

All results below were produced on 28 Nov 2026 on macOS (Apple Silicon), Node 26.13, Google Chrome (stable) and Playwright 1.65 Chromium.

## 1. Unit tests: `npm test` (Vitest)

| File | What it covers |
|---|---|
| `src/nlu/nlu.test.ts` | The number grammar in English, Hindi (Devanagari and romanised) and Kannada: lakh, crore, *dedh*, *saade*, ಒಂದೂವರೆ, fused Kannada compounds, Indic digits, ₹/Rs. Also spoken digit strings, spoken years, and dates in three languages (including missing-year and invalid dates). Per-field extraction: names, code-mixed occupation and income (both example sentences from the brief), small, monthly and conflicting amounts, phone length, spoken email, districts across scripts, course and year (semester, "final year"), consent and negation. Regression: a cut-off "ನನ್ನ ಹೆಸರು" is not stored as a name. |
| `src/domain/session.test.ts` | Form initialisation, explicit transitions, invalid events ignored, multi-field answers, provisional → confirmed, **spoken correction changes only the named field**, a correction offered instead of "yes", **confirmed values never silently overwritten**, ambiguity clarification, re-ask and suggesting typing, repeat, skip rules, validation errors (age), Hindi and Kannada code-mixed flows, system-provenance declaration date, full interview → review readiness, critical-field confirmation gate, final-consent gate, voice correction on the review screen. |
| `src/domain/hostel.test.ts` | The second form completes on the same engine: different fields, a multi-field answer (district + distance), a choice field, and a Hindi choice. |
| `src/speech/recognizer.test.ts` | Web Speech adapter with a fake `SpeechRecognition`: unsupported browser, continuous listening across a natural pause and end-of-turn after silence, interim text kept when the user taps stop, error-code mapping. |
| `src/pdf/pdf.test.ts` | The PDF is valid (`%PDF-`), has one page, and is **text-extracted with PDF.js like an ordinary viewer**. It contains every value including `₹90,000`, the declaration line, the signature disclaimer and the sample banner. Missing required fields print "Not provided (required)". The blank template is recognised by its identifier, and random bytes are rejected. |

| `src/speech/audio.test.ts` | WAV header, resampling, peak normalisation with a gain cap. End-pointer: natural pause, noisy room above the default threshold, isolated noise spikes, reverb just under the threshold, no speech, 30 s cap. |
| `src/speech/providers.test.ts` | Provider selection. Pulse recogniser with the server mocked: transcript, processing state, every server error mapped without falling back to another service, empty transcript, cancellation. Transcript response validation. Lightning: failure reported (so the caller falls back), per-language availability, caching only static prompts, cancel (no overlapping playback), sentence chunking. Secret isolation: frontend source and built bundle contain no key, provider host or `VITE_` secret; `.dev.vars`/`.env` git-ignored. |
| `functions/api/speech/speech.test.ts` | Pages Functions with `fetch` mocked: config hides secrets and reports each missing protection; access token, cross-origin, enable flag; language, media type, WAV format, duration and size validated **before any paid call**; en → pre-recorded endpoint with Bearer auth; kn → India-region streaming WebSocket (PCM frames + `close_stream`); upstream 401 → safe error + refund, no key echoed; 429 retried exactly once; timeout not retried; malformed upstream JSON; persistent lifetime budget and per-client daily limit in KV; TTS fixed model/voice regardless of client fields, text bounds, empty audio. |

Result: **133 tests passed** across 8 files (`npm test`).

Offline evaluation: `npm run eval` scores recorded transcripts with the real dialogue engine. See `docs/SPEECH-EVALUATION.md`.

## 2. Browser tests: `npm run test:e2e` (Playwright)

These run against the **production bundle** (`npm run build && vite preview`, port 4317) on two projects: `desktop-chromium` (1440×900) and `mobile-chromium` (Pixel 7). Each test **fails on any console error or uncaught page error**.

Speech input in these tests uses the **simulated recognizer** (`?simulate=1`). The test injects transcripts through `window.__vaaniSim.say()`, and the UI shows a banner reading "Simulated speech input (automated test mode)". Everything after recognition is production code: the interpreter, state machine, review, gates and PDF. **These tests do not prove the microphone works.** Section 3 covers that.

| Test | Checks |
|---|---|
| Full scholarship journey | All questions answered, the multi-field occupation + income answer, Yes button, spoken correction ₹80,000 → ₹90,000 with occupation untouched, 9-digit phone clarification, skip email, declaration, review, final consent gate, **downloaded file is a real PDF** |
| Review gate | A typed edit of a critical field makes it provisional, which blocks Continue until it is confirmed individually |
| Kannada code-mixed | "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand" → ₹80,000, ರೈತ, Kannada read-back |
| Persistence | Reload keeps the confirmed fields and the current question |
| Permission denied | Error guidance shown; typing still works |
| Unsupported browser | Speech API removed → message shown, mic disabled, typed answers work |
| Upload | Random PDF rejected honestly; the downloaded blank template is recognised |

| Premium speech (`e2e/premium.spec.ts`) | `/api/speech/*` mocked at the network layer and Chromium's fake microphone. Pulse and Lightning selected → mic **disabled until the separate Smallest.ai consent** → real capture → WAV upload with `audio/wav`, `RIFF` header and access code → transcript fills the form; provider chip shown; TTS requests carry only `{text, lang}`. Failure: quota error shown, confirmed answers intact, **still on Pulse (no silent switch)**, Lightning failure falls back to the device voice with a notice. Static hosting: premium options disabled, browser speech default. |

Result: **20 / 20 passed** (10 tests × 2 viewports).

## 3. Real microphone verification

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

## 3b. Smallest.ai live testing (paid, opt-in)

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

- `npm run build` passes: type-check (`tsc -b`) plus the Vite production bundle.
- Production bundle served locally with `vite preview` and tested by the whole e2e suite.
- Layout checked by screenshots at 1440×900 and Pixel 7 (412×915). See `docs/screenshots/`.
- Accessibility (manual review):
  - visible focus ring (3 px jade)
  - all controls are native buttons, inputs and labels
  - `aria-live` on Vaani's prompt and the mic state
  - `role="log"` on the transcript, `role="radiogroup"` on the choices, `aria-pressed` on the mic
  - `prefers-reduced-motion` disables animation
  - body text 17 px; ink #1b2420 on paper #f6f2ea gives about 14:1 contrast; secondary text #5c6760 gives about 5.2:1
  - Kannada and Devanagari use Noto Sans with taller line-height

## 5. Known issues / not tested

- Safari, Firefox and Edge recognition were **not tested**.
- Android Chrome was tested only by viewport emulation, not on a device.
- Recognition accuracy for real human speakers (accents, noise) has not been measured, for either provider. All acoustic tests use synthesised voices.
- Smallest.ai voices were chosen from catalog tags; nobody has listened to them yet.
- Workers KV quota accounting is eventually consistent (see CLOUDFLARE-DEPLOYMENT.md). It is not yet a Durable Object.
- Kannada spoken replies need an installed Kannada voice. Chrome on macOS lists macOS voices such as Soumya, but Chrome on Windows or Linux has none.
- The interpreter's vocabulary is bounded (see README → Known limitations).
