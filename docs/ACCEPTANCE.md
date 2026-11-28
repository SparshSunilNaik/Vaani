# Human acceptance script — v0.3.0-rc.1

**Status: PENDING.** No human test has been recorded yet. Everything else in `docs/TESTING.md` is automated or used synthetic speech.

**Setup:**

- Open **https://vaani-2gz.pages.dev** in desktop Chrome with a real microphone in a normal room.
- Your access code is in the git-ignored file `.local-secrets/production-access-code.txt` on your Mac. Enter it on the Form step. Never share it publicly or show it on screen.
- Alternatively, run locally: `npm run dev:quota` and `npm run dev:full`, then open http://localhost:8788.
- Click **Clear session** before each journey.

**Fictional applicant** (never use real data):

| Field | Value |
|---|---|
| Name | **Ananya Rao** (Kannada: ಅನನ್ಯಾ ರಾವ್, Hindi: अनन्या राव) |
| Date of birth | 14 August 2006 |
| College | Government First Grade College, Dharwad |
| Course | B.Com, 2nd year |
| Father | farmer |
| Annual family income | ₹80,000, later corrected to ₹90,000 |
| District | Dharwad |
| Mobile | 98450 12345 |

Estimated cost of the full script: under $0.05. It is not logged automatically; add a row to `USAGE-LEDGER.md`.

For each item, record **Pass / Fail / Notes**. Write down what Vaani *heard* (shown in the transcript) when something goes wrong.

| # | Check | Steps | Expected | Result | Notes |
|---|---|---|---|---|---|
| 1 | English scholarship journey | Language: English → Allow voice + code → answer every question by voice | Each answer is read back aloud by Meher and confirmed with "yes". Review shows all values. | ☐ | |
| 2 | Multi-field answer | At the family question say: "My father is a farmer, and our annual family income is eighty thousand." | Both fields become amber ("Needs your OK") in one turn | ☐ | |
| 3 | Incorrect number → clarification | At the mobile question say only nine digits | "I heard 9 digits…" and it asks again. Nothing is stored. | ☐ | |
| 4 | Spoken correction | At the district question say: "Actually, change our annual income to ninety thousand." | Only income changes, and Vaani says "replacing ₹80,000". Occupation stays green. | ☐ | |
| 5 | Final confirmation and PDF | Review → Continue → tick approval → Generate → Download | Generate is disabled until ticked. The PDF opens and shows ₹90,000, the sample banner and an empty signature box. | ☐ | |
| 6 | Kannada journey | Clear session → ಕನ್ನಡ → complete by voice | Kannada voice (Deepashri) asks the questions. Kannada answers are understood. | ☐ | |
| 7 | Kannada–English mix | Family question: "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand" | Occupation ರೈತ (ತಂದೆ), ₹80,000 | ☐ | |
| 8 | Hindi journey | Clear session → हिन्दी → complete by voice | Hindi voice (Meher) asks the questions. Hindi answers are understood. | ☐ | |
| 9 | Hindi–English mix | Family question: "Mere papa farmer hain, annual income assi hazaar" | Farmer (Father), ₹80,000 | ☐ | |
| 10 | Hostel form | Clear session → Form step → Student Hostel request → complete → PDF | All 8 fields filled, and the PDF downloads | ☐ | |
| 11 | Microphone denied | In Chrome site settings, block the microphone → tap the mic | Clear "Microphone access was blocked" message. Typing still works. Progress is kept. | ☐ | |
| 12 | Service failure and retry | Switch off Wi-Fi mid-conversation, tap the mic, then turn Wi-Fi back on and tap **Try again** | The error explains itself and answers stay intact. Retry works after the service is restored. | ☐ | |
| 13 | Interrupt and no self-capture | While Vaani is speaking, tap the mic | Vaani stops speaking at once. Your answer, not Vaani's voice, appears in the transcript. | ☐ | |
| 14 | Refresh and clear | Refresh mid-interview, then use **Clear session** | Refresh resumes at the same question. Clear session returns home and **Resume** disappears. | ☐ | |
| 15 | Credential-free mode | Leave **Allow voice** unticked on the live site, or run `npm run dev` locally | No mic is shown, with an explanation. The whole form completes by typing, and the PDF downloads. | ☐ | |

## Owner observations (fill in)

- Date / browser / microphone:
- Voice naturalness (en / hi / kn):
- Recognition problems (what was said → what was heard):
- Anything confusing in the flow:
- Decision: ☐ Accept RC as v0.3.0 ☐ Fix listed issues first
