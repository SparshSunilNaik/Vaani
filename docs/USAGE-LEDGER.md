# Smallest.ai usage ledger

Estimated from published pay-as-you-go prices on 2026-11-28 (Pulse ≈ $0.003–0.004/min, Lightning v3.1 Pro ≈ $0.195 per 10K characters), rounded up. The Smallest.ai console balance is the source of truth. Development budget: **$1.00**.

| Time (UTC) | Request | Units | Est. cost (USD) | Result |
|---|---|---|---|---|
| 2026-11-28T14:45:37Z | TTS auth check, lightning_v3.1_pro, "Hi" | 2 chars | 0.00004 | HTTP 200 |
| 2026-11-28T14:49:47Z | Pulse STT en | 5.3 s | 0.00040 | ok |
| 2026-11-28T14:49:56Z | Pulse STT kn | 4.5 s | 0.00033 | ok |
| 2026-11-28T14:50:02Z | Pulse STT en | 3.0 s | 0.00020 | ok |
| 2026-11-28T14:50:03Z | Pulse STT en | 3.9 s | 0.00027 | ok |
| 2026-11-28T14:50:04Z | Pulse STT en | 5.3 s | 0.00040 | ok |
| 2026-11-28T14:50:04Z | Pulse STT en | 3.8 s | 0.00027 | ok |
| 2026-11-28T14:50:05Z | Pulse STT en | 4.7 s | 0.00033 | ok |
| 2026-11-28T14:50:06Z | Pulse STT en | 4.5 s | 0.00033 | ok |
| 2026-11-28T14:50:07Z | Pulse STT hi | 4.5 s | 0.00033 | ok |
| 2026-11-28T14:50:08Z | Pulse STT hi | 3.2 s | 0.00027 | ok |
| 2026-11-28T14:50:09Z | Pulse STT hi | 1.9 s | 0.00013 | ok |
| 2026-11-28T14:50:10Z | Pulse STT hi | 4.7 s | 0.00033 | ok |
| 2026-11-28T14:50:11Z | Pulse STT hi | 3.7 s | 0.00027 | ok |
| 2026-11-28T14:50:12Z | Pulse STT hi | 2.9 s | 0.00020 | ok |
| 2026-11-28T14:50:13Z | Pulse STT kn | 4.5 s | 0.00033 | ok |
| 2026-11-28T14:50:13Z | Pulse STT kn | 3.1 s | 0.00027 | ok |
| 2026-11-28T14:50:14Z | Pulse STT kn | 2.9 s | 0.00020 | ok |
| 2026-11-28T14:50:15Z | Pulse STT kn | 4.1 s | 0.00033 | ok |
| 2026-11-28T14:50:16Z | Pulse STT kn | 6.1 s | 0.00047 | ok |
| 2026-11-28T14:50:17Z | Pulse STT kn | 3.6 s | 0.00027 | ok |
| 2026-11-28T14:50:18Z | Lightning TTS en | 72 chars | 0.00140 | ok |
| 2026-11-28T14:50:19Z | Pulse STT en | 3.7 s | 0.00027 | ok |
| 2026-11-28T14:50:20Z | Lightning TTS en | 58 chars | 0.00113 | ok |
| 2026-11-28T14:50:20Z | Pulse STT en | 4.3 s | 0.00033 | ok |
| 2026-11-28T14:50:21Z | Lightning TTS hi | 71 chars | 0.00138 | ok |
| 2026-11-28T14:50:22Z | Pulse STT hi | 4.5 s | 0.00033 | ok |
| 2026-11-28T14:50:23Z | Lightning TTS hi | 61 chars | 0.00119 | ok |
| 2026-11-28T14:50:23Z | Pulse STT hi | 4.3 s | 0.00033 | ok |
| 2026-11-28T14:50:24Z | Lightning TTS kn | 63 chars | 0.00123 | ok |
| 2026-11-28T14:50:25Z | Pulse STT kn | 5.4 s | 0.00040 | ok |
| 2026-11-28T14:50:26Z | Lightning TTS kn | 68 chars | 0.00133 | ok |
| 2026-11-28T14:50:27Z | Pulse STT kn | 7.0 s | 0.00047 | ok |
| 2026-11-28T14:52:24Z | Pulse STT, acoustic comparison (1 turns, ≤12 s each) | ≤0.2 min | 0.00080 (upper bound) | done |
| 2026-11-28T14:55:14Z | Pulse STT, acoustic comparison (2 turns, ≤12 s each) | ≤0.4 min | 0.00160 (upper bound) | done |
| 2026-11-28T15:04:55Z | Pulse STT, acoustic comparison (18 turns, ≤12 s each) | ≤3.6 min | 0.01440 (upper bound) | done |
| 2026-11-28T15:11:02Z | Lightning TTS in-app check (intro + first question, en and kn) | ~470 chars | 0.00920 (upper bound) | done |
| 2026-11-28T15:12:22Z | Lightning TTS in-app check after chunking (kn intro + question) | 225 chars | 0.00439 | done |
| ≈2026-11-28T15:31Z | Lightning TTS via Durable Object ledger integration check (session 3) | 27 chars | 0.00053 | done |
| ≈2026-11-28T15:45Z | Pulse STT, acoustic smoke test of simplified app (2 turns, ≤12 s each) (session 3) | ≤0.4 min | 0.00160 (upper bound) | done |
| ≈2026-11-28T16:30Z | PRODUCTION check (session 4): Lightning TTS ×3 (en/hi/kn) + Pulse STT ×3 round trip via vaani-2gz.pages.dev | 192 chars + ~16 s | 0.00448 | done |
| 2026-11-28T16:33:35Z | PRODUCTION acoustic check (session 4): real Chrome + physical mic → vaani-2gz.pages.dev, Pulse STT (3 turns, ≤12 s each) | ≤0.6 min | 0.00240 (upper bound) | done |
| ≈2026-11-28T17:10Z | PRODUCTION "not speaking" investigation and fix verification: Lightning TTS, intro + first question ×9 sessions (en/hi/kn, Chrome + WebKit) + one read-back | ≈2,450 chars | 0.04780 (estimate) | done |
| ≈2026-11-28T17:20Z | Demo film: aborted production capture before the per-visitor limit (2 TTS + 1 STT) | ≈326 chars + 6 s | 0.00680 (estimate) | stopped by rate limit |
| ≈2026-11-28T17:25Z | Demo film: pre-check of owner's 15 voice takes via live Pulse | 85.6 s | 0.00571 | done |
| ≈2026-11-28T17:55Z | Demo film: 3 captured sessions on the local build (same key): Lightning ×31 replies + Pulse ×11 clips | 2,838 chars + 61.5 s | 0.05944 | done |

## Total

**Estimated cumulative total: $0.1749** of the $1.00 approved testing budget (about 17.5%). These are upper-bound estimates from published prices; the Smallest.ai console is the source of truth.

Production's own Durable Object ledger independently caps spend through Vaani at $0.25/day and $0.90 lifetime.
