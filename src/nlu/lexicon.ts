/**
 * Concept lexicons. Each concept has a canonical English value (what is
 * written on the form) and surface forms in English, romanised Hindi,
 * Devanagari and Kannada — including transliterations of English words that
 * hi-IN / kn-IN recognisers commonly emit (फार्मर, ಫಾರ್ಮರ್).
 */

export interface Concept {
  value: string
  forms: string[]
}

export const OCCUPATIONS: Concept[] = [
  { value: 'Farmer', forms: ['farmer', 'farming', 'farm', 'फार्म', 'ಫಾರ್ಮ್', 'agriculture', 'agriculturist', 'cultivator', 'kisan', 'kisaan', 'kheti', 'किसान', 'खेती', 'कृषक', 'कृषि', 'फार्मर', 'ರೈತ', 'ರೈತರು', 'ಕೃಷಿ', 'ಕೃಷಿಕ', 'ಬೇಸಾಯ', 'ವ್ಯವಸಾಯ', 'ಫಾರ್ಮರ್', 'ಒಕ್ಕಲು'] },
  { value: 'Daily-wage labourer', forms: ['labourer', 'laborer', 'labour', 'labor', 'daily wage', 'daily wages', 'coolie', 'mazdoor', 'majdoor', 'mazdur', 'मजदूर', 'मजदूरी', 'दिहाड़ी', 'दिहाडी', 'ಕೂಲಿ', 'ಕಾರ್ಮಿಕ', 'ಕೂಲಿಕಾರ'] },
  { value: 'Teacher', forms: ['teacher', 'lecturer', 'professor', 'shikshak', 'adhyapak', 'शिक्षक', 'अध्यापक', 'टीचर', 'ಶಿಕ್ಷಕ', 'ಶಿಕ್ಷಕಿ', 'ಮೇಷ್ಟ್ರು', 'ಟೀಚರ್', 'ಉಪನ್ಯಾಸಕ'] },
  { value: 'Auto-rickshaw driver', forms: ['auto driver', 'rickshaw driver', 'auto rickshaw', 'auto chalak', 'ऑटो ड्राइवर', 'ऑटो चालक', 'ಆಟೋ ಚಾಲಕ', 'ಆಟೋ ಡ್ರೈವರ್'] },
  { value: 'Driver', forms: ['driver', 'chalak', 'ड्राइवर', 'चालक', 'ಚಾಲಕ', 'ಡ್ರೈವರ್'] },
  { value: 'Shopkeeper', forms: ['shopkeeper', 'shop', 'kirana', 'dukaan', 'dukan', 'dukandar', 'दुकानदार', 'दुकान', 'किराना', 'ಅಂಗಡಿ', 'ಅಂಗಡಿಯವರು', 'ಕಿರಾಣಿ'] },
  { value: 'Small business', forms: ['business', 'businessman', 'trader', 'vyapar', 'vyapari', 'व्यापार', 'व्यापारी', 'बिजनेस', 'ವ್ಯಾಪಾರ', 'ವ್ಯಾಪಾರಿ', 'ಉದ್ಯಮ', 'ಬಿಸಿನೆಸ್'] },
  { value: 'Tailor', forms: ['tailor', 'darzi', 'darji', 'दर्जी', 'टेलर', 'ದರ್ಜಿ', 'ಟೈಲರ್'] },
  { value: 'Homemaker', forms: ['homemaker', 'housewife', 'home maker', 'grihini', 'gruhini', 'गृहिणी', 'ಗೃಹಿಣಿ'] },
  { value: 'Government employee', forms: ['government employee', 'government job', 'govt job', 'government service', 'sarkari naukri', 'sarkari', 'सरकारी नौकरी', 'सरकारी', 'ಸರ್ಕಾರಿ ನೌಕರ', 'ಸರ್ಕಾರಿ ಕೆಲಸ', 'ಸರ್ಕಾರಿ'] },
  { value: 'Private-sector employee', forms: ['private job', 'private company', 'company job', 'private employee', 'प्राइवेट नौकरी', 'प्राइवेट', 'ಖಾಸಗಿ', 'ಖಾಸಗಿ ಕೆಲಸ', 'ಪ್ರೈವೇಟ್'] },
  { value: 'Weaver', forms: ['weaver', 'weaving', 'bunkar', 'बुनकर', 'ನೇಕಾರ', 'ನೇಯ್ಗೆ'] },
  { value: 'Fisher', forms: ['fisherman', 'fisher', 'fishing', 'machuara', 'मछुआरा', 'ಮೀನುಗಾರ', 'ಮೀನುಗಾರಿಕೆ'] },
  { value: 'Carpenter', forms: ['carpenter', 'badhai', 'बढ़ई', 'बढई', 'ಬಡಗಿ', 'ಕಾರ್ಪೆಂಟರ್'] },
  { value: 'Construction worker', forms: ['mason', 'construction worker', 'construction', 'mistri', 'मिस्त्री', 'राजमिस्त्री', 'ಗಾರೆ', 'ಮೇಸ್ತ್ರಿ', 'ಕಟ್ಟಡ ಕಾರ್ಮಿಕ'] },
  { value: 'Electrician', forms: ['electrician', 'इलेक्ट्रीशियन', 'बिजली मिस्त्री', 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್'] },
  { value: 'Mechanic', forms: ['mechanic', 'मैकेनिक', 'ಮೆಕ್ಯಾನಿಕ್'] },
  { value: 'Nurse', forms: ['nurse', 'नर्स', 'ನರ್ಸ್', 'ದಾದಿ'] },
  { value: 'Retired', forms: ['retired', 'pensioner', 'सेवानिवृत्त', 'रिटायर', 'ನಿವೃತ್ತ', 'ರಿಟೈರ್'] },
]

export const RELATIONS: Concept[] = [
  { value: 'Father', forms: ['father', 'dad', 'papa', 'pappa', 'pita', 'pitaji', 'abba', 'पिता', 'पिताजी', 'पापा', 'ಅಪ್ಪ', 'ತಂದೆ', 'ಅಪ್ಪಾಜಿ', 'ಅಪ್ಪನ', 'ತಂದೆಯವರು'] },
  { value: 'Mother', forms: ['mother', 'mom', 'mum', 'mummy', 'maa', 'mata', 'mataji', 'ammi', 'माता', 'मां', 'मम्मी', 'माताजी', 'ಅಮ್ಮ', 'ತಾಯಿ', 'ಅಮ್ಮನ'] },
  { value: 'Guardian', forms: ['guardian', 'uncle', 'chacha', 'mama', 'abhibhavak', 'अभिभावक', 'चाचा', 'मामा', 'ಪೋಷಕ', 'ಮಾವ', 'ಚಿಕ್ಕಪ್ಪ'] },
]

export const COURSES: { value: string; pattern: RegExp }[] = [
  { value: 'B.Com', pattern: /\bb\.?\s?com\b|\bbee com\b|bachelor of commerce|बी\s?कॉम|बीकॉम|ಬಿ\s?ಕಾಂ|ಬಿಕಾಂ/ },
  { value: 'B.Sc', pattern: /\bb\.?\s?sc\b|\bbsc\b|bachelor of science|बी\s?एससी|बीएससी|ಬಿ\s?ಎಸ್ಸಿ|ಬಿಎಸ್ಸಿ|ಬಿ\.?ಎಸ್‌?ಸಿ/ },
  { value: 'B.A.', pattern: /\bb\.\s?a\b\.?|\bb a\b|\bba\b|bachelor of arts|बी\s?ए(?=\s|$)|बीए(?=\s|$)|ಬಿ\s?ಎ(?=\s|$)|ಬಿಎ(?=\s|$)/ },
  { value: 'B.E.', pattern: /\bb\.\s?e\b\.?|\bb e\b|\bengineering\b|bachelor of engineering|इंजीनियरिंग|ಇಂಜಿನಿಯರಿಂಗ್|ಎಂಜಿನಿಯರಿಂಗ್|ಬಿ\s?ಇ(?=\s|$)/ },
  { value: 'B.Tech', pattern: /\bb\.?\s?tech\b|बी\s?टेक|बीटेक|ಬಿ\s?ಟೆಕ್|ಬಿಟೆಕ್/ },
  { value: 'BCA', pattern: /\bb\.?\s?c\.?\s?a\b|बीसीए|ಬಿಸಿಎ/ },
  { value: 'BBA', pattern: /\bb\.?\s?b\.?\s?a\b|बीबीए|ಬಿಬಿಎ/ },
  { value: 'MBBS', pattern: /\bm\.?\s?b\.?\s?b\.?\s?s\b|एमबीबीएस|ಎಂಬಿಬಿಎಸ್/ },
  { value: 'B.Pharm', pattern: /\bb\.?\s?pharm(a|acy)?\b|ಬಿ\s?ಫಾರ್ಮ್/ },
  { value: 'B.Ed', pattern: /\bb\.?\s?ed\b|बी\s?एड|ಬಿ\s?ಎಡ್/ },
  { value: 'Nursing', pattern: /\bnursing\b|नर्सिंग|ನರ್ಸಿಂಗ್/ },
  { value: 'Diploma', pattern: /\bdiploma\b|\bpolytechnic\b|डिप्लोमा|ಡಿಪ್ಲೊಮಾ|ಡಿಪ್ಲೋಮಾ/ },
  { value: 'PUC', pattern: /\bpuc\b|pre university|पीयूसी|ಪಿಯುಸಿ/ },
  { value: 'ITI', pattern: /\biti\b|आईटीआई|ಐಟಿಐ/ },
  { value: 'M.Com', pattern: /\bm\.?\s?com\b|एम\s?कॉम|ಎಂ\s?ಕಾಂ/ },
  { value: 'M.Sc', pattern: /\bm\.?\s?sc\b|एमएससी|ಎಂ\s?ಎಸ್ಸಿ/ },
  { value: 'MBA', pattern: /\bm\.?\s?b\.?\s?a\b|एमबीए|ಎಂಬಿಎ/ },
  { value: 'MCA', pattern: /\bm\.?\s?c\.?\s?a\b|एमसीए|ಎಂಸಿಎ/ },
  { value: 'LLB', pattern: /\bl\.?\s?l\.?\s?b\b|एलएलबी|ಎಲ್‌?ಎಲ್‌?ಬಿ/ },
]

export const SUBJECTS: Concept[] = [
  { value: 'Computer Science', forms: ['computer science', 'computers', 'cs', 'cse', 'कंप्यूटर साइंस', 'ಕಂಪ್ಯೂಟರ್ ಸೈನ್ಸ್', 'ಕಂಪ್ಯೂಟರ್'] },
  { value: 'Mechanical', forms: ['mechanical', 'मैकेनिकल', 'ಮೆಕ್ಯಾನಿಕಲ್'] },
  { value: 'Civil', forms: ['civil', 'सिविल', 'ಸಿವಿಲ್'] },
  { value: 'Electronics', forms: ['electronics', 'ece', 'इलेक्ट्रॉनिक्स', 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್'] },
  { value: 'Electrical', forms: ['electrical', 'eee', 'इलेक्ट्रिकल', 'ಎಲೆಕ್ಟ್ರಿಕಲ್'] },
  { value: 'Physics', forms: ['physics', 'भौतिकी', 'ಭೌತಶಾಸ್ತ್ರ'] },
  { value: 'Chemistry', forms: ['chemistry', 'रसायन', 'ರಸಾಯನಶಾಸ್ತ್ರ'] },
  { value: 'Mathematics', forms: ['mathematics', 'maths', 'math', 'गणित', 'ಗಣಿತ'] },
  { value: 'Economics', forms: ['economics', 'अर्थशास्त्र', 'ಅರ್ಥಶಾಸ್ತ್ರ'] },
  { value: 'Agriculture', forms: ['agriculture', 'agri', 'ಕೃಷಿ ವಿಜ್ಞಾನ'] },
  { value: 'Kannada', forms: ['kannada literature', 'ಕನ್ನಡ ಸಾಹಿತ್ಯ'] },
]

/** Districts — Karnataka in full, plus a few large districts elsewhere. Canonical English names. */
export const DISTRICTS: Concept[] = [
  ['Bagalkot', 'ಬಾಗಲಕೋಟೆ', 'bagalkote'], ['Ballari', 'ಬಳ್ಳಾರಿ', 'bellary'], ['Belagavi', 'ಬೆಳಗಾವಿ', 'belgaum', 'बेलगाम'],
  ['Bengaluru Urban', 'ಬೆಂಗಳೂರು', 'bangalore', 'bengaluru', 'बेंगलुरु', 'बैंगलोर', 'ಬೆಂಗಳೂರು ನಗರ'], ['Bengaluru Rural', 'ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ', 'bangalore rural', 'bengaluru rural'],
  ['Bidar', 'ಬೀದರ್', 'बीदर'], ['Chamarajanagar', 'ಚಾಮರಾಜನಗರ', 'chamarajanagara'], ['Chikkaballapur', 'ಚಿಕ್ಕಬಳ್ಳಾಪುರ'],
  ['Chikkamagaluru', 'ಚಿಕ್ಕಮಗಳೂರು', 'chikmagalur'], ['Chitradurga', 'ಚಿತ್ರದುರ್ಗ'], ['Dakshina Kannada', 'ದಕ್ಷಿಣ ಕನ್ನಡ', 'mangalore', 'mangaluru', 'ಮಂಗಳೂರು'],
  ['Davanagere', 'ದಾವಣಗೆರೆ', 'davangere'], ['Dharwad', 'ಧಾರವಾಡ', 'धारवाड़', 'धारवाड', 'dharwar'], ['Gadag', 'ಗದಗ'],
  ['Hassan', 'ಹಾಸನ', 'हासन'], ['Haveri', 'ಹಾವೇರಿ'], ['Kalaburagi', 'ಕಲಬುರಗಿ', 'gulbarga', 'kalburgi', 'गुलबर्गा'], ['Kodagu', 'ಕೊಡಗು', 'coorg'],
  ['Kolar', 'ಕೋಲಾರ'], ['Koppal', 'ಕೊಪ್ಪಳ'], ['Mandya', 'ಮಂಡ್ಯ', 'मांड्या'], ['Mysuru', 'ಮೈಸೂರು', 'mysore', 'मैसूर'],
  ['Raichur', 'ರಾಯಚೂರು', 'रायचूर'], ['Ramanagara', 'ರಾಮನಗರ'], ['Shivamogga', 'ಶಿವಮೊಗ್ಗ', 'shimoga'], ['Tumakuru', 'ತುಮಕೂರು', 'tumkur'],
  ['Udupi', 'ಉಡುಪಿ', 'उडुपी'], ['Uttara Kannada', 'ಉತ್ತರ ಕನ್ನಡ', 'karwar', 'ಕಾರವಾರ'], ['Vijayapura', 'ವಿಜಯಪುರ', 'bijapur'],
  ['Vijayanagara', 'ವಿಜಯನಗರ', 'hospet', 'hosapete'], ['Yadgir', 'ಯಾದಗಿರಿ', 'yadagiri'], ['Hubballi-Dharwad', 'ಹುಬ್ಬಳ್ಳಿ', 'hubli', 'hubballi', 'हुबली'],
  ['Pune', 'पुणे', 'ಪುಣೆ'], ['Mumbai', 'मुंबई', 'ಮುಂಬೈ', 'bombay'], ['Hyderabad', 'हैदराबाद', 'ಹೈದರಾಬಾದ್'], ['Chennai', 'चेन्नई', 'ಚೆನ್ನೈ', 'madras'],
  ['Lucknow', 'लखनऊ'], ['Patna', 'पटना'], ['Jaipur', 'जयपुर'], ['Varanasi', 'वाराणसी', 'banaras', 'बनारस'], ['Indore', 'इंदौर'],
  ['Bhopal', 'भोपाल'], ['Nagpur', 'नागपुर'], ['Kolkata', 'कोलकाता', 'calcutta'], ['New Delhi', 'दिल्ली', 'delhi', 'new delhi'],
].map(([value, ...rest]) => ({ value, forms: [value.toLowerCase(), ...rest] }))

/** Intent cue lists. Multi-word cues are matched as phrases. */
export const YES = ['yes', 'yeah', 'yep', 'yup', 'correct', 'right', 'that is right', 'thats right', "that's right", 'ok', 'okay', 'sure', 'confirm', 'confirmed', 'fine', 'perfect', 'haan', 'haa', 'han', 'ha', 'ji', 'haanji', 'haan ji', 'sahi', 'sahi hai', 'theek', 'thik', 'theek hai', 'bilkul', 'हां', 'हाँ', 'हा', 'जी', 'जी हां', 'सही', 'सही है', 'ठीक', 'ठीक है', 'बिल्कुल', 'बिलकुल', 'ಹೌದು', 'ಸರಿ', 'ಸರಿ ಇದೆ', 'ಹೂಂ', 'ಹಾಂ', 'ಓಕೆ', 'ಆಯ್ತು', 'ಹೌದ']
export const NO = ['no', 'nope', 'wrong', 'incorrect', 'not correct', 'not right', 'nahi', 'nahin', 'nai', 'na', 'galat', 'नहीं', 'नही', 'ना', 'गलत', 'ಇಲ್ಲ', 'ಬೇಡ', 'ತಪ್ಪು', 'ಅಲ್ಲ', 'ಸರಿ ಇಲ್ಲ']
export const CORRECTION = ['actually', 'change', 'correct it', 'correction', 'update', 'instead', 'sorry', 'i mean', 'i meant', 'not that', 'make it', 'replace', 'edit', 'fix', 'badlo', 'badal do', 'badliye', 'asal mein', 'darasal', 'galti', 'kar do', 'kar dijiye', 'kar dena', 'कर दो', 'कर दीजिए', 'कर दें', 'बदलो', 'बदल दो', 'बदलिए', 'बदलें', 'असल में', 'दरअसल', 'गलती', 'माफ', 'ಬದಲಾಯಿಸಿ', 'ಬದಲಿಸಿ', 'ಬದಲು', 'ಸರಿಪಡಿಸಿ', 'ತಿದ್ದಿ', 'ಕ್ಷಮಿಸಿ', 'ನಿಜವಾಗಿ', 'ಅಲ್ಲ']
export const REPEAT = ['repeat', 'again', 'say again', 'say that again', 'pardon', 'come again', 'what', 'phir se', 'fir se', 'dobara', 'dubara', 'फिर से', 'दोबारा', 'दुबारा', 'क्या', 'ಮತ್ತೊಮ್ಮೆ', 'ಇನ್ನೊಮ್ಮೆ', 'ಮತ್ತೆ ಹೇಳಿ', 'ಏನು']
export const SKIP = ['skip', 'skip it', 'pass', 'next', "don't have", 'dont have', 'do not have', 'none', 'nothing', 'no email', 'not available', 'nahi hai', 'chhod do', 'chod do', 'नहीं है', 'छोड़ दो', 'छोड दो', 'कोई नहीं', 'ಬಿಟ್ಟುಬಿಡಿ', 'ಬಿಡಿ', 'ಇಲ್ಲ', 'ಮುಂದೆ']
export const REVIEW = ['review', 'show form', 'show my form', 'finish', 'done', "i'm done", 'that is all', 'bas', 'ho gaya', 'खत्म', 'हो गया', 'बस', 'ಮುಗಿಯಿತು', 'ಸಾಕು', 'ಪರಿಶೀಲನೆ']
export const AGREE = ['i agree', 'agree', 'agreed', 'i accept', 'accept', 'i declare', 'yes i agree', 'sahmat', 'manjoor', 'manzoor', 'सहमत', 'मंजूर', 'मैं सहमत हूं', 'मैं सहमत हूँ', 'स्वीकार', 'ಒಪ್ಪುತ್ತೇನೆ', 'ಒಪ್ಪಿಗೆ', 'ಸಮ್ಮತಿ', 'ನಾನು ಒಪ್ಪುತ್ತೇನೆ']
export const MONTHLY = ['per month', 'a month', 'monthly', 'every month', 'each month', 'mahina', 'mahine', 'mahinā', 'har mahine', 'प्रति माह', 'महीना', 'महीने', 'मासिक', 'ತಿಂಗಳು', 'ತಿಂಗಳಿಗೆ', 'ಪ್ರತಿ ತಿಂಗಳು', 'ಮಾಸಿಕ']
