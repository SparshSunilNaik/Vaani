# Hackathon context: Scaler × Wispr Flow, "India Runs on Voice"

## What we could verify (28 Nov 2026)

Official page: https://hackos.scaler.com/wispr/

| Item | Status |
|---|---|
| Round 2 dates | The public page says the problem statement went live **27 Nov**, **builds are due 29 Nov**, and the shortlist is out on 2 Dec. The owner's dashboard reportedly says **30 Nov**. ⚠️ **Conflict: treat 29 Nov as the safe deadline unless the dashboard is confirmed.** |
| Round 2 judging criteria | **Not public.** The FAQ says criteria are shared inside each round when it goes live, which means the participant dashboard. They are copied below once the owner provides them. |
| Submission requirements | Not on the public page. The owner's brief lists: public GitHub repo (runnable, no secrets), YouTube demo ≤ 3 min (public or unlisted), PDF pitch deck, and an optional live URL. |
| AI tools | Allowed ("Use the editor, terminal and AI tools you like"). |
| Languages | Any Indian language. |
| Team | Solo or up to 3 members. This entry is solo. |
| Wispr Flow usage | A participant reported a Round 1 dashboard line, "use Wispr Flow for your submissions to qualify". This is **unverified**. Check the Round 2 dashboard. |
| Finale | In person, 13 Dec, Scaler campus Bengaluru (from press coverage). |

## Likely evaluation dimensions → where Vaani addresses them

The official rubric isn't public, so this maps to the dimensions the brief emphasises.

| Dimension | What Vaani shows | Where |
|---|---|---|
| A **genuinely working voice-first flow** | The whole scholarship form can be completed by speaking, using Smallest.ai Pulse (speech-to-text) and Lightning v3.1 Pro (voice) in English, Hindi and Kannada. Verified with a physical microphone and real Chrome using synthetic speakers. Human acceptance is pending. | `useVoice.ts`, `functions/api/speech/*`, `scripts/real-speech-check.mjs` |
| Rooted in a real Indian need | Scholarship forms put people off: ₹ amounts said as lakh/hazaar/ಸಾವಿರ, mixed-language answers, unfamiliar English forms. | `nlu/numbers.ts`, `nlu/lexicon.ts` |
| Indian languages and code-mixing | "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand" and "Mere papa farmer hain, annual income assi hazaar" both resolve to Farmer (Father) and ₹80,000. | `nlu/nlu.test.ts` |
| Trust and safety | Answers start provisional. Critical values must be confirmed individually. Confirmed values are never silently overwritten. No fabricated signatures. Every value shows its provenance. | `domain/dialogue.ts`, `Review.tsx` |
| Corrections by voice | "Actually, change our annual income to ninety thousand" changes only that field and Vaani reads back what it replaced. | `session.test.ts`, `e2e/journey.spec.ts` |
| Real output | A downloadable, populated PDF that ordinary viewers can read (checked by PDF.js text extraction in tests). | `pdf/buildPdf.ts` |
| Accessibility | Large controls, keyboard support, visible focus, ARIA live regions, reduced-motion support, Yes/No buttons as an alternative to speaking, typed fallback, Indic fonts. | `ui/components.tsx` |
| Privacy honesty | Explicit consent before any audio or reply text goes to Smallest.ai, a third party named in the UI. The API key stays on the server, and spending is capped atomically. Data stays in localStorage and can be cleared. Without credentials the app says voice isn't set up and works fully by typing. | `SpeechSettings.tsx`, `workers/quota` |
| Generality (not hard-coded) | A second form (hostel request) runs on the same engine with different fields, questions and validation. | `domain/forms/hostel.ts` |

## Demo requirements checklist

- [x] Public GitHub repository with runnable source and no secrets
- [ ] YouTube video ≤ 3 minutes (later session; see `DEMO-SCRIPT.md`)
- [ ] PDF pitch deck (later session)
- [ ] Live URL (optional; see `CLOUDFLARE-DEPLOYMENT.md`). Rotate the Smallest.ai key first, and keep voice behind the access code.
- [ ] Owner acceptance run (`ACCEPTANCE.md`), then tag `v0.3.0`
- [ ] Confirm the Round 2 rubric and the exact deadline on the dashboard
- [ ] Confirm whether Wispr Flow usage must be shown or declared
