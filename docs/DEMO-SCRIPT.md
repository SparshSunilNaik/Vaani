# Demo script (draft): target 165 seconds

Record in **desktop Chrome**, 1440×900, on an HTTPS URL or `localhost` (`npm run dev:quota` + `npm run dev:full`), with a real microphone. Do **not** use `?simulate=1` in the video. **Never show the API key, `.dev.vars`, the access code (it is a password field, so keep it masked) or the Cloudflare/Smallest.ai dashboards on screen.**

Before recording:

- Open the app, click **Clear session**, then do one throwaway mic tap so Chrome's microphone permission prompt is out of the way. Enter the access code off-camera.
- Use the fictional applicant **Ananya Rao**.

| Time | Screen | Action / narration |
|---|---|---|
| 0:00–0:15 | Home | "Millions of students lose scholarships to forms they can't navigate, written in English and full of lakh-vs-thousand traps. Vaani turns the form into a conversation." Click **Start**. |
| 0:15–0:28 | Language | Show the Kannada, Hindi and English cards ("Speaks and listens · voice Deepashri / Meher"). Choose **English** for the main take, or Kannada if your recognition is reliable on camera. |
| 0:28–0:40 | Form | Point to the privacy panel: "answers stay in this browser; your voice is processed by Smallest.ai only after you allow it". Tick **Allow voice** (enter the access code off-camera beforehand). Show the second form, the hostel request, briefly: "same engine, different schema". Begin. |
| 0:40–1:25 | Conversation | Answer by voice: name → yes; date of birth → yes; college → yes; "B.Com second year" → yes. Then the key moment: **"My father is a farmer, and our annual family income is eighty thousand."** Show both fields filling as provisional (amber). Say "yes" and they turn green. |
| 1:25–1:45 | Conversation | **Correction:** "Actually, change our annual income to ninety thousand." Vaani: "Updated… now ₹90,000, replacing ₹80,000. Is that correct?" Say "yes". Note that only that field changed. |
| 1:45–2:00 | Conversation | Ambiguity: say a 9-digit phone number. Vaani says "I heard 9 digits…". Repeat it correctly. Say "skip" for email, then "I agree" for the declaration. |
| 2:00–2:20 | Review | Show the provenance line ("From what you said: …"), the **Must confirm** chips and the disabled Continue button until everything is confirmed. |
| 2:20–2:40 | Confirm → Done | Show the final consent box, generate the PDF and open it. Show the populated values, the "SAMPLE FORM" band and the empty signature box ("Vaani does not create signatures"). |
| 2:40–2:50 | Code-mixing cut-in (optional) | 8-second clip in a Kannada session: "ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand" → Farmer (ರೈತ), ₹80,000. |
| 2:50–3:00 | Close | "Vaani: every document should be a conversation." Show the repo URL. |

Honesty notes for narration:

- Don't say "works offline" or "no data leaves the device". Voice goes to Smallest.ai through Vaani's server.
- Don't claim arbitrary document understanding. Vaani fills its supported sample templates.
- Vaani's voice is Smallest.ai Lightning: Meher for English and Hindi, Deepashri for Kannada. It works in any browser, with no locally installed voices needed.
