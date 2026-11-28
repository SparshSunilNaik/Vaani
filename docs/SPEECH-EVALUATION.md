# Speech evaluation: browser-native vs Smallest.ai (28 Nov 2026)

> **Status (v0.3.0-rc.1):** this comparison is the evidence behind the decision to make Smallest.ai the only speech provider. Browser-native speech has since been **removed** from the app. The data in `eval/results/` is kept as a historical record and is re-scored offline by `npm run eval`.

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
| Browser, acoustic (2.5 s end timer, final) | 12/24 (50%) | 8/15 (53%) | 1/3 | 1/18 | 3.86 s |
| Browser, acoustic (1.6 s end timer, earlier) | 10/24 (42%) | 7/15 (47%) | 1/3 | 1/18 | 2.90 s |
| **Pulse, acoustic** | **18/24 (75%)** | **14/15 (93%)** | **3/3** | 0/18 | **2.03 s** |
| Pulse, clean file | 20/24 (83%) | 14/15 (93%) | 3/3 | 0/18 | 0.41 s (server round trip) |

**About the critical-number denominators.** The first version of this report gave Chrome 8/**14** and Pulse 14/**15**. The difference came from a bug in the evaluator:

- When a recogniser produced **no transcript**, that item's critical fields were left out of the denominator instead of counted as misses.
- Chrome's one empty result (`hi-mixed`, which includes the income) therefore vanished from its total.

The bug is fixed (`eval/evaluate.eval.ts`), and the **same recorded transcripts** were re-scored. No new measurements were taken. The comparable figures are **8/15 (53%) for Chrome vs 14/15 (93%) for Pulse**.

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

(These are kept for honesty. Pulse is now the only recogniser, so these cases rely on Vaani's read-back, clarification and typing.)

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

The voices were chosen from catalog tags (young, Indian accent, Educational/Conversational; `deepashri` is tagged with a Kannada accent). The owner has since auditioned Lightning and found it substantially more natural than browser synthesis. Formal per-language feedback is pending in `docs/ACCEPTANCE.md`.

## Post-simplification smoke check (v0.3.0-rc.1)

After the browser-speech code was removed, two utterances were run through the final app (real Chrome, physical microphone, Pulse via the Durable Object ledger). Data: `eval/smoke/`. This is a smoke check, not a benchmark.

| Item | Pulse transcript | End of speech → transcript |
|---|---|---|
| en-family | "My father is a farmer, and our annual family income is eighty thousand rupees." | 1.9 s |
| kn-correction | "ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ" | 2.1 s |

## Limitations

- Synthetic speakers, one room, one microphone, one run, n = 18. This is indicative, not a benchmark.
- System output volume was 25% and was left unchanged. Real users speak closer to the microphone, which probably helps both providers.
- Chrome's errors are partly Vaani's integration: its end-of-turn timer. That is why both timer settings are reported.
- Pricing figures are estimates from published rates. Check the Smallest.ai console.

## Conclusion

On this corpus, **Smallest.ai Pulse was more accurate than Chrome's built-in recognition in all three languages. The margin was small for English (7/8 vs 6/8) and large for Hindi (6/8 vs 3/8) and Kannada (5/8 vs 3/8). It was much better on critical numbers (14/15 vs 8/15) and corrections (3/3 vs 1/3), and faster**. It is not better in every item (kn-family occupation). Vaani's confirmation and ambiguity rules were **not** loosened for either provider: every value is still read back and must be confirmed.
