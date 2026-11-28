# Speech evaluation summary

Generated 2026-11-28T15:09:34.439Z by eval/evaluate.eval.ts from 4 recorded run(s).

| Run | Path | Field accuracy | Critical numbers | Corrections | Recognition failures | Median latency |
|---|---|---|---|---|---|---|
| parser-baseline | ground-truth text (no recognition) | 24/24 (100%) | 15/15 (100%) | 3/3 (100%) | 0/18 | n/a |
| browser-webspeech (1.6 s end timer, superseded) | acoustic (macOS voice → speakers → Mac mic → Chrome) | 10/24 (42%) | 7/14 (50%) | 1/3 (33%) | 1/18 | 2895 ms |
| browser-webspeech | acoustic (macOS voice → speakers → Mac mic → Chrome) | 12/24 (50%) | 8/14 (57%) | 1/3 (33%) | 1/18 | 3862 ms |
| smallest-pulse | acoustic (macOS voice → speakers → Mac mic → Chrome) | 18/24 (75%) | 14/15 (93%) | 3/3 (100%) | 0/18 | 2028 ms |
| smallest-pulse | clean file (macOS voice → 16 kHz WAV → /api/speech/stt) | 20/24 (83%) | 14/15 (93%) | 3/3 (100%) | 0/18 | 405 ms |

## parser-baseline — ground-truth text (no recognition)

| Item | Transcript | Fields | Misses |
|---|---|---|---|
| en-name-pause | My name is Ananya Rao. | 1/1 | ✓ |
| en-dob | I was born on the fourteenth of August, two thousand six. | 1/1 | ✓ |
| en-family | My father is a farmer, and our annual family income is eighty thousand rupees. | 2/2 | ✓ |
| en-correction | Actually, change our annual income to ninety thousand. | 1/1 | ✓ |
| en-phone | My mobile number is nine eight four five zero, one two three four five. | 1/1 | ✓ |
| en-lakh | My mother is a teacher and the family income is one lakh twenty thousand. | 2/2 | ✓ |
| hi-family | मेरे पापा किसान हैं, और हमारी सालाना आय अस्सी हज़ार रुपये है। | 2/2 | ✓ |
| hi-dob | मेरी जन्म तिथि चौदह अगस्त दो हज़ार छह है। | 1/1 | ✓ |
| hi-correction | मेरी आय नब्बे हज़ार कर दो। | 1/1 | ✓ |
| hi-phone | मेरा मोबाइल नंबर है नौ आठ चार पांच शून्य, एक दो तीन चार पांच। | 1/1 | ✓ |
| hi-mixed | Mere papa farmer hain, annual income assi hazaar. | 2/2 | ✓ |
| hi-name-pause | मेरा नाम अनन्या राव है। | 1/1 | ✓ |
| kn-family | ನಮ್ಮ ತಂದೆ ರೈತರು, ವಾರ್ಷಿಕ ಆದಾಯ ಎಂಬತ್ತು ಸಾವಿರ ರೂಪಾಯಿ. | 2/2 | ✓ |
| kn-correction | ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ. | 1/1 | ✓ |
| kn-name-pause | ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್. | 1/1 | ✓ |
| kn-dob | ನನ್ನ ಜನ್ಮ ದಿನಾಂಕ ಹದಿನಾಲ್ಕು ಆಗಸ್ಟ್ ಎರಡು ಸಾವಿರದ ಆರು. | 1/1 | ✓ |
| kn-phone | ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಒಂಬತ್ತು ಎಂಟು ನಾಲ್ಕು ಐದು ಸೊನ್ನೆ, ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು. | 1/1 | ✓ |
| kn-mixed | ನಮ್ಮ ತಂದೆ ಫಾರ್ಮರ್, ಇಯರ್ಲಿ ಇನ್‌ಕಮ್ ಎಂಬತ್ತು ಸಾವಿರ. | 2/2 | ✓ |

## browser-webspeech (1.6 s end timer, superseded) — acoustic (macOS voice → speakers → Mac mic → Chrome)

| Item | Transcript | Fields | Misses |
|---|---|---|---|
| en-name-pause | my name is | 0/1 | fullName=∅ |
| en-dob | I was going on the 14th of August 2006 | 1/1 | ✓ |
| en-family | my father is a Farm and | 1/2 | annualIncome=∅ |
| en-correction | actually change how will annual income to 90000 | 1/1 | ✓ |
| en-phone | my mobile number is 9845 0 1 2 3 4 5 | 1/1 | ✓ |
| en-lakh | my mother is a teacher and the family income is 100000 20000 | 1/2 | annualIncome=20000 |
| hi-family | मेरे पापा की शान है और हमारी सालाना आय 80000 रुपए है | 1/2 | guardianOccupation=∅ |
| hi-dob | मेरी जन्म तिथि 14 | 0/1 | dateOfBirth=∅ |
| hi-correction | मेरी | 0/1 | annualIncome=80000 |
| hi-phone | मेरा मोबाइल नंबर है | 0/1 | mobile=∅ |
| hi-mixed | — no result | 0/2 | no transcript |
| hi-name-pause | मेरा नाम अनन्या रावत है | 0/1 | fullName=अनन्या रावत |
| kn-family | ನಮ್ಮ ತಂದೆ ರೈತರು ವಾರ್ಷಿಕ ಆದಾಯ 80000 | 2/2 | ✓ |
| kn-correction | ಬದಲಾಯಿಸಿ | 0/1 | annualIncome=80000 |
| kn-name-pause | ನನ್ನ ಹೆಸರು | 0/1 | fullName=∅ |
| kn-dob | ನನ್ನ ಜನ್ಮ ದಿನಾಂಕ 14 ಆಗಸ್ಟ್ 26 | 0/1 | dateOfBirth=∅ |
| kn-phone | ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಒಂಬತ್ತು 8 4 5 0 1 2 3 4 5 | 1/1 | ✓ |
| kn-mixed | ನಮ್ಮ ತಂದೆ ಚಾನೆಲ್ 80000 | 1/2 | guardianOccupation=∅ |

## browser-webspeech — acoustic (macOS voice → speakers → Mac mic → Chrome)

| Item | Transcript | Fields | Misses |
|---|---|---|---|
| en-name-pause | my name is Tanya Rao | 0/1 | fullName=Tanya Rao |
| en-dob | I was boring on the 14th of August 2006 | 1/1 | ✓ |
| en-family | my father is a Farm and I will animal family income is 80000 | 2/2 | ✓ |
| en-correction | actually change our annual income to 90000 | 1/1 | ✓ |
| en-phone | my mobile number is 9845 0 1 2 3 4 5 | 1/1 | ✓ |
| en-lakh | my mother is a teacher and the family income is 100000 20000 | 1/2 | annualIncome=20000 |
| hi-family | मेरे पापा किस है और हमारी सालाना आय ऐसी हजार रुपए है | 0/2 | guardianOccupation=∅, annualIncome=∅ |
| hi-dob | मेरी जन्म तिथि 14 अगस्त 2006 है | 1/1 | ✓ |
| hi-correction | मेरी | 0/1 | annualIncome=80000 |
| hi-phone | मेरा मोबाइल नंबर है 9845012345 | 1/1 | ✓ |
| hi-mixed | — no result | 0/2 | no transcript |
| hi-name-pause | मेरा नाम अनन्या राव है | 1/1 | ✓ |
| kn-family | ನಮ್ಮ ತಂದೆ ರೈತರು ವಾರ್ಷಿಕ ಆದಾಯ 80,000 | 2/2 | ✓ |
| kn-correction | ಬದಲಾಯಿಸಿ | 0/1 | annualIncome=80000 |
| kn-name-pause | ನನ್ನ ಹೆಸರು ಅನನ್ಯರ | 0/1 | fullName=ಅನನ್ಯರ |
| kn-dob | ನನ್ನ ಜನ್ಮ ದಿನಾಂಕ 14 ಆಗಸ್ಟ್ 26 | 0/1 | dateOfBirth=∅ |
| kn-phone | ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಒಂಬತ್ತು 8 4 5 0 1 2 3 4 5 | 1/1 | ✓ |
| kn-mixed | ನಮ್ಮ ತಂದೆ ಚಾನೆಲ್ | 0/2 | annualIncome=∅, guardianOccupation=∅ |

## smallest-pulse — acoustic (macOS voice → speakers → Mac mic → Chrome)

| Item | Transcript | Fields | Misses |
|---|---|---|---|
| en-name-pause | My name is Panyarao. | 0/1 | fullName=Panyarao |
| en-dob | I was born on the 14th of August, 2006. | 1/1 | ✓ |
| en-family | My father is a farmer, and our annual family income is eighty thousand rupees. | 2/2 | ✓ |
| en-correction | Actually, change our annual income to ninety thousand. | 1/1 | ✓ |
| en-phone | My mobile number is nine eight four five zero one two three four five. | 1/1 | ✓ |
| en-lakh | My mother is a teacher and the family income is one lakh twenty thousand. | 2/2 | ✓ |
| hi-family | मेरे पापा किसान हैं और हमारी सालाना आय अस्सी हजार रुपए है | 2/2 | ✓ |
| hi-dob | मेरी जन्मतिथि चौदह अगस्त दो हजार छः है | 1/1 | ✓ |
| hi-correction | मेरी आय नब्बे हज़ार कर दो | 1/1 | ✓ |
| hi-phone | मेरा मोबाइल नंबर है नौ आठ चार पांच शून्य एक दो तीन चार पांच | 1/1 | ✓ |
| hi-mixed | Dear papa from you will income a sea hazard | 0/2 | guardianOccupation=∅, annualIncome=∅ |
| hi-name-pause | मेरा नाम अनन्या राव है। | 1/1 | ✓ |
| kn-family | ನಮ್ಮ ಸಂದೇಶಕರು ವಾರ್ಷಿಕ ಆದಾಯ ಎಂಬತ್ತು ಸಾವಿರ ರುಪಾಯಿ | 1/2 | guardianOccupation=∅ |
| kn-correction | ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ. | 1/1 | ✓ |
| kn-name-pause | ನನ್ನ ಹೆಸರು ಅನನ್ಯ ರಾ? ವ್ | 0/1 | fullName=ಅನನ್ಯ ರಾ ವ್ |
| kn-dob | ನನ್ನ ಜನ್ಮ ದಿನಾಂಕ ಹದಿನಾಲ್ಕು ಆಗಸ್ಟ್ ಎರಡು ಸಾವಿರದ ಆರು. | 1/1 | ✓ |
| kn-phone | ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಒಂಬತ್ತು ಎಂಟು ನಾಲ್ಕು ಐದು ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು. | 1/1 | ✓ |
| kn-mixed | ನಮ್ಮ ತಂದೆ ಟಾರ್ಮರ್ ಇಯರ್ಲಿ ಇನ್ಕಮ್ ಎಂಬತ್ತು ಸಾವಿರ. | 1/2 | guardianOccupation=∅ |

## smallest-pulse — clean file (macOS voice → 16 kHz WAV → /api/speech/stt)

| Item | Transcript | Fields | Misses |
|---|---|---|---|
| en-name-pause | My name is Anyarao. | 0/1 | fullName=Anyarao |
| en-dob | I was born on the fourteenth of August, two thousand six. | 1/1 | ✓ |
| en-family | My father is a farm, and our annual family income is eighty thousand rupees. | 2/2 | ✓ |
| en-correction | Actually, change our annual income to ninety thousand. | 1/1 | ✓ |
| en-phone | My mobile number is nine eight four five zero one two three four five. | 1/1 | ✓ |
| en-lakh | My mother is a teacher and the family income is one lakh twenty thousand. | 2/2 | ✓ |
| hi-family | मेरे पापा किसान हैं और हमारी सालाना आय 80 हज़ार रुपए है। | 2/2 | ✓ |
| hi-dob | मेरी जन्म तिथि चौदह अगस्त दो हज़ार छह है | 1/1 | ✓ |
| hi-correction | मेरी आय 90 हज़ार कर दो | 1/1 | ✓ |
| hi-phone | मेरा mobile number है नौ आठ चार पांच शून्य एक दो तीन चार पांच | 1/1 | ✓ |
| hi-mixed | मियर पापा फार्म रहैन ऐनुअल इनकम अस्सी हजार | 2/2 | ✓ |
| hi-name-pause | मेरा नाम अनन्या राव है। | 1/1 | ✓ |
| kn-family | ನಮ್ಮ ತಂದೆ ರೈತರು ವಾರ್ಷಿಕ ಆದಾಯ 80,000 ರೂಪಾಯಿಯಿ. | 2/2 | ✓ |
| kn-correction | ಆದಾಯವನ್ನು 90,000ಕ್ಕೆ ಬದಲಾಯಿಸಿ. | 1/1 | ✓ |
| kn-name-pause | ನನ್ನ ಹೆಸರು? ಅನನ್ಯ ರಾವ್ | 0/1 | fullName=ಅನನ್ಯ ರಾವ್ |
| kn-dob | ನನ್ನ ಜನ್ಮ ದಿನಾಂಕ ಹದಿನಾಲ್ಕು ಆಗಸ್ಟ್ ಎರಡು ಸಾವಿರದ ಆರು. | 1/1 | ✓ |
| kn-phone | ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ 98450123. | 0/1 | mobile=∅ |
| kn-mixed | ನಮ್ಮ ತಂದೆ ಟಾರ್ಮರ್ ಇಯರ್ಲಿ ಇನ್ಕಮ್ 80,000. | 1/2 | guardianOccupation=∅ |
