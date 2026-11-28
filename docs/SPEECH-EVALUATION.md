# Speech evaluation: browser-native vs Smallest.ai (28 Nov 2026)

## Method

The same 18-utterance corpus (`scripts/speech-corpus.json`) was used throughout:

- 6 utterances each in English, Hindi and Kannada
- coverage: names with a natural pause, dates, currency (thousand/lakh/hazaar/ಸಾವಿರ), phone digits, multi-field answers, Hindi–English and Kannada–English mixing, and spoken corrections

Speakers were macOS voices: Rishi (en-IN), Lekha (hi-IN) and Soumya (kn-IN). All transcripts are scored by `npm run eval`, which feeds them into **Vaani's real dialogue engine** at the right question and checks the extracted field values. **Recognition quality is reported separately from parser quality.**

| Run | How the audio reached the recogniser |
|---|---|
| Parser baseline | No recognition: the ground-truth text is fed directly. This is the ceiling. |
| **Acoustic, browser** | The voice plays from the Mac speakers, the **physical microphone** picks it up, and Chrome's Web Speech API (Google) transcribes it inside Vaani's UI. |
| **Acoustic, Pulse** | Same speakers and mic. Vaani's capture (local end-pointing, 16 kHz WAV) sends it to `/api/speech/stt`, then to Smallest.ai Pulse. |
| Pulse, clean file | The synthesised WAV is posted directly, with no room acoustics. |

The two acoustic runs were **interleaved per utterance**: same room, volume and microphone, a fresh Chrome profile each time. Answers to earlier questions were typed so each utterance answered the intended question.

## Results

Recorded data: `eval/results/*.json`. Item-level detail: `eval/results/SUMMARY.md`.

| Run | Field accuracy | Critical numbers (income, phone, DOB) | Spoken corrections | No transcript | Median end-of-speech → transcript |
|---|---|---|---|---|---|
| Parser baseline | 24/24 (100%) | 15/15 | 3/3 | – | – |
| Browser, acoustic (2.5 s end timer, current) | 12/24 (50%) | 8/14 (57%) | 1/3 | 1/18 | 3.86 s |
| Browser, acoustic (1.6 s end timer, previous) | 10/24 (42%) | 7/14 (50%) | 1/3 | 1/18 | 2.90 s |
| **Pulse, acoustic** | **18/24 (75%)** | **14/15 (93%)** | **3/3** | 0/18 | **2.03 s** |
| Pulse, clean file | 20/24 (83%) | 14/15 (93%) | 3/3 | 0/18 | 0.41 s (server round trip) |

By language, acoustic fields correct:

| Language | Browser | Pulse |
|---|---|---|
| English (6 items, 8 fields) | 6/8 | 7/8 |
| Hindi (6 items, 8 fields) | 3/8 | 6/8 |
| Kannada (6 items, 8 fields) | 3/8 | 5/8 |

Per-item outcomes are in `eval/results/SUMMARY.md`. The gap is largest for Hindi and Kannada. In English the two providers are close.

**Where Pulse did better:**

- **No truncation.** Chrome often stopped mid-sentence: "मेरी", "ಬದಲಾಯಿಸಿ", "my father is a Farm and…". Pulse sends the whole utterance after Vaani's own end-pointing.
- Hindi words: "किसान" correct (Chrome: "किस", "की शान"), "अस्सी हजार" correct (Chrome: "ऐसी हजार").
- The Hindi and Kannada spoken corrections succeeded. Chrome failed both.

**Where Pulse did worse or equal:**

- **kn-family**: Chrome got "ನಮ್ಮ ತಂದೆ ರೈತರು" right, while Pulse acoustic heard "ನಮ್ಮ ಸಂದೇಶಕರು". The income was right in both. Pulse on the clean file got it right.
- **Names in English**: both failed ("Panyarao"/"Anyarao" vs "Tanya Rao").
- **Romanised Hinglish spoken by an English voice** (hi-mixed): both failed. This is an unrealistic speaker for that input.
- **Kannada phone digits**: on the clean file, Pulse dropped two digits ("98450123"). Vaani's phone-length rule asked again instead of storing it. Acoustic Pulse got all ten.

**Latency.** Pulse ends the turn with local voice-activity detection: 1.6 s of silence, then about 0.4–0.6 s of network and recognition. Chrome's turn ends on a timer after its last result event, so it is slower with the more forgiving 2.5 s timer.

## Text-to-speech: Lightning v3.1 Pro

| Language | Voice | Server latency (59–110 KB MP3 per reply) | Round-trip check (Lightning audio → Pulse) |
|---|---|---|---|
| English | `meher` (language `en`) | 1.04–1.06 s | 2/2 keywords; "₹80,000" read as "80,000 rupees" |
| Hindi | `meher` (language `hi`) | ~0.96 s | 2/2; "₹80,000" read as "80,000 rupees" |
| Kannada | `deepashri` (language `kn`) | 1.23–1.55 s | 2/2; "₹80,000" read as **"ಎಂಬತ್ತು ಸಾವಿರ ರೂಪಾಯಿ"** |

Browser TTS has effectively zero latency where a voice exists. However, Chrome has **no Kannada voice** (it relies on an OS voice such as macOS Soumya), while Lightning provides one everywhere.

The voices were chosen from catalog tags (young, Indian accent, Educational/Conversational; `deepashri` is tagged with a Kannada accent). **Nobody has listened to them yet. The owner should audition them** (the audio files are kept locally by `scripts/smallest-live-check.mjs`) and can change them in `functions/_lib/smallest.ts`.

## Limitations

- Synthetic speakers, one room, one microphone, one run, n = 18. This is indicative, not a benchmark.
- System output volume was 25% and was left unchanged. Real users speak closer to the microphone, which probably helps both providers.
- Chrome's errors are partly Vaani's integration: its end-of-turn timer. That is why both timer settings are reported.
- Pricing figures are estimates from published rates. Check the Smallest.ai console.

## Conclusion

On this corpus, **Smallest.ai Pulse was more accurate than Chrome's built-in recognition in all three languages. The margin was small for English (7/8 vs 6/8) and large for Hindi (6/8 vs 3/8) and Kannada (5/8 vs 3/8). It was much better on critical numbers and corrections, and faster**. It is not better in every item (kn-family occupation). Vaani's confirmation and ambiguity rules were **not** loosened for either provider: every value is still read back and must be confirmed.
