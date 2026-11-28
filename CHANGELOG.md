# Changelog

Versions follow `MAJOR.MINOR.PATCH[-rc.N]`. The version lives in `package.json`. Git tags are created only after the owner accepts a release candidate.

## v0.3.0-rc.1 — 28 Nov 2026 (release candidate, feature-frozen)

**Speech: Smallest.ai only**

- Smallest.ai Pulse is the sole speech-to-text provider:
  - English and Hindi use the pre-recorded endpoint.
  - Kannada uses the India-region streaming endpoint.
- Smallest.ai Lightning v3.1 Pro is the sole voice: `meher` for English and Hindi, `deepashri` for Kannada.
- Removed browser-native speech recognition and synthesis, the provider selectors, the automatic browser fallback and the related settings.
- Simpler consent: one "Allow voice" checkbox, plus the access code when the server requires it.

**Graceful degradation**

- Without a speech server, Vaani says that voice isn't set up, hides the microphone, and the whole flow, including the PDF, works by typing.
- Transcription failures keep progress and offer **Try again** or typing. Reply-audio failures keep the text on screen and offer **Play again**.
- Typing is tucked behind "Type instead" while voice works, and becomes prominent after an error or when voice is unavailable.

**Spending protection**

- New atomic quota ledger: a SQLite-backed Durable Object in a small separate Worker (`workers/quota`).
- Daily, lifetime and per-client caps are reserved atomically before each paid call. The server fails closed if the ledger is unreachable.
- Concurrency was verified locally.
- The KV ledger remains only as an explicit `ALLOW_KV_QUOTA=true` opt-in for private testing.

**Fixes**

- The Form step no longer renders an empty frame (the default form is selected during the transition).
- The intro now says "tap the microphone or type".
- The speech evaluator counted a missing transcript's critical fields out of the denominator. It is fixed and the original data re-scored: Chrome's critical-number score is now 8/15 instead of the earlier 8/14.

**Tests**

- 133 unit and Functions tests; 32 browser tests (16 scenarios × desktop and mobile).
- New: credential-free completion to PDF, hostel PDF, consent enforcement, STT and TTS failure with retry, quota and access-code errors, playback/microphone coordination, Clear session, and the confirmation gate.

**Known open items before v0.3.0**

- The Smallest.ai API key must be **rotated** (it was exposed in an AI conversation).
- Human acceptance testing is **pending** (`docs/ACCEPTANCE.md`).
- Not deployed.

## v0.2.0 — 28 Nov 2026 (`24a9f51`)

Optional Smallest.ai speech behind Cloudflare Pages Functions, with KV quota, alongside browser speech. Includes the acoustic browser-vs-Pulse evaluation.

## v0.1.0 — 28 Nov 2026 (`ef2ee48`–`e0cfad5`)

First complete voice-first scholarship flow with browser speech, the deterministic multilingual interpreter, review, confirmation, PDF export and the hostel form.
