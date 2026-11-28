import type { Lang } from '../domain/types'

const S = {
  steps: { en: ['Language', 'Form', 'Conversation', 'Review', 'Confirm', 'Download'], hi: ['भाषा', 'फ़ॉर्म', 'बातचीत', 'जांच', 'पुष्टि', 'डाउनलोड'], kn: ['ಭಾಷೆ', 'ನಮೂನೆ', 'ಸಂಭಾಷಣೆ', 'ಪರಿಶೀಲನೆ', 'ದೃಢೀಕರಣ', 'ಡೌನ್‌ಲೋಡ್'] },
  clear: { en: 'Clear session', hi: 'सत्र साफ़ करें', kn: 'ಸೆಷನ್ ಅಳಿಸಿ' },
  back: { en: 'Back', hi: 'वापस', kn: 'ಹಿಂದೆ' },
  chooseLanguage: { en: 'Which language would you like to speak?', hi: 'आप किस भाषा में बात करना चाहेंगे?', kn: 'ನೀವು ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಬಯಸುತ್ತೀರಿ?' },
  chooseForm: { en: 'Choose the form to fill', hi: 'भरने के लिए फ़ॉर्म चुनें', kn: 'ತುಂಬಬೇಕಾದ ನಮೂನೆಯನ್ನು ಆರಿಸಿ' },
  begin: { en: 'Begin conversation', hi: 'बातचीत शुरू करें', kn: 'ಸಂಭಾಷಣೆ ಆರಂಭಿಸಿ' },
  fields: { en: 'fields', hi: 'फ़ील्ड', kn: 'ಕ್ಷೇತ್ರಗಳು' },
  confirmedOf: { en: 'confirmed', hi: 'पुष्ट', kn: 'ದೃಢೀಕೃತ' },
  tapToSpeak: { en: 'Tap to speak', hi: 'बोलने के लिए दबाएं', kn: 'ಮಾತನಾಡಲು ಒತ್ತಿ' },
  listening: { en: 'Listening… tap to stop', hi: 'सुन रही हूं… रोकने के लिए दबाएं', kn: 'ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಒತ್ತಿ' },
  processing: { en: 'Understanding…', hi: 'समझ रही हूं…', kn: 'ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ…' },
  speaking: { en: 'Vaani is speaking — tap to interrupt', hi: 'वाणी बोल रही है — बीच में बोलने के लिए दबाएं', kn: 'ವಾಣಿ ಮಾತನಾಡುತ್ತಿದ್ದಾಳೆ — ಮಧ್ಯೆ ಮಾತನಾಡಲು ಒತ್ತಿ' },
  repeat: { en: 'Repeat', hi: 'दोहराएं', kn: 'ಪುನರಾವರ್ತಿಸಿ' },
  yes: { en: 'Yes, correct', hi: 'हां, सही है', kn: 'ಹೌದು, ಸರಿ' },
  no: { en: 'No, change it', hi: 'नहीं, बदलें', kn: 'ಇಲ್ಲ, ಬದಲಿಸಿ' },
  typeInstead: { en: 'Or type your answer', hi: 'या अपना जवाब टाइप करें', kn: 'ಅಥವಾ ನಿಮ್ಮ ಉತ್ತರವನ್ನು ಟೈಪ್ ಮಾಡಿ' },
  send: { en: 'Send', hi: 'भेजें', kn: 'ಕಳುಹಿಸಿ' },
  transcript: { en: 'Conversation transcript', hi: 'बातचीत का लेखा', kn: 'ಸಂಭಾಷಣೆಯ ಪ್ರತಿಲಿಪಿ' },
  you: { en: 'You', hi: 'आप', kn: 'ನೀವು' },
  goReview: { en: 'Review form', hi: 'फ़ॉर्म देखें', kn: 'ನಮೂನೆ ಪರಿಶೀಲಿಸಿ' },
  unanswered: { en: 'Not answered', hi: 'उत्तर नहीं', kn: 'ಉತ್ತರಿಸಿಲ್ಲ' },
  provisional: { en: 'Needs your OK', hi: 'पुष्टि बाकी', kn: 'ದೃಢೀಕರಣ ಬಾಕಿ' },
  confirmed: { en: 'Confirmed', hi: 'पुष्ट', kn: 'ದೃಢೀಕೃತ' },
  needs_clarification: { en: 'Needs clarification', hi: 'स्पष्टीकरण चाहिए', kn: 'ಸ್ಪಷ್ಟೀಕರಣ ಬೇಕು' },
  skipped: { en: 'Skipped', hi: 'छोड़ा', kn: 'ಬಿಡಲಾಗಿದೆ' },
  reviewTitle: { en: 'Review your application', hi: 'अपना आवेदन जांचें', kn: 'ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಪರಿಶೀಲಿಸಿ' },
  reviewLead: {
    en: 'Check every value. Important details marked "must confirm" need your individual confirmation. You can correct anything by speaking or typing.',
    hi: 'हर जानकारी जांचें। "पुष्टि ज़रूरी" वाली जानकारी की अलग से पुष्टि करें। आप बोलकर या टाइप करके कुछ भी सुधार सकते हैं।',
    kn: 'ಪ್ರತಿ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ. "ದೃಢೀಕರಣ ಕಡ್ಡಾಯ" ಎಂದಿರುವ ವಿವರಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದೃಢೀಕರಿಸಿ. ಮಾತಿನಲ್ಲಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಏನನ್ನಾದರೂ ತಿದ್ದಬಹುದು.',
  },
  mustConfirm: { en: 'Must confirm', hi: 'पुष्टि ज़रूरी', kn: 'ದೃಢೀಕರಣ ಕಡ್ಡಾಯ' },
  confirm: { en: 'Confirm', hi: 'पुष्टि करें', kn: 'ದೃಢೀಕರಿಸಿ' },
  edit: { en: 'Edit', hi: 'बदलें', kn: 'ತಿದ್ದಿ' },
  save: { en: 'Save', hi: 'सहेजें', kn: 'ಉಳಿಸಿ' },
  cancel: { en: 'Cancel', hi: 'रद्द करें', kn: 'ರದ್ದುಮಾಡಿ' },
  confirmRest: { en: 'Confirm all other values', hi: 'बाकी सभी की पुष्टि करें', kn: 'ಉಳಿದೆಲ್ಲವನ್ನೂ ದೃಢೀಕರಿಸಿ' },
  continueConfirm: { en: 'Continue to final confirmation', hi: 'अंतिम पुष्टि पर जाएं', kn: 'ಅಂತಿಮ ದೃಢೀಕರಣಕ್ಕೆ ಮುಂದುವರಿಸಿ' },
  continueInterview: { en: 'Continue conversation', hi: 'बातचीत जारी रखें', kn: 'ಸಂಭಾಷಣೆ ಮುಂದುವರಿಸಿ' },
  missing: { en: 'Still missing', hi: 'अभी बाकी', kn: 'ಇನ್ನೂ ಬಾಕಿ' },
  toConfirm: { en: 'Waiting for your confirmation', hi: 'आपकी पुष्टि बाकी', kn: 'ನಿಮ್ಮ ದೃಢೀಕರಣ ಬಾಕಿ' },
  sayCorrection: { en: 'Say a correction', hi: 'बोलकर सुधारें', kn: 'ಮಾತಿನಲ್ಲಿ ತಿದ್ದಿ' },
  correctionHint: {
    en: 'For example: "Change my income to ninety thousand"',
    hi: 'जैसे: "मेरी आय नब्बे हजार कर दो"',
    kn: 'ಉದಾ.: "ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ"',
  },
  heardFrom: { en: 'From what you said', hi: 'आपके कहे अनुसार', kn: 'ನೀವು ಹೇಳಿದ್ದರಿಂದ' },
  typedFrom: { en: 'From what you typed', hi: 'आपके टाइप के अनुसार', kn: 'ನೀವು ಟೈಪ್ ಮಾಡಿದ್ದರಿಂದ' },
  editedBy: { en: 'Edited by you', hi: 'आपने बदला', kn: 'ನೀವು ತಿದ್ದಿದ್ದು' },
  systemFrom: { en: 'Set automatically', hi: 'अपने आप भरा गया', kn: 'ಸ್ವಯಂಚಾಲಿತವಾಗಿ' },
  previously: { en: 'previously', hi: 'पहले', kn: 'ಹಿಂದೆ' },
  finalTitle: { en: 'Final confirmation', hi: 'अंतिम पुष्टि', kn: 'ಅಂತಿಮ ದೃಢೀಕರಣ' },
  finalLead: {
    en: 'These are the details that matter most. Please read them once more before Vaani creates your PDF.',
    hi: 'ये सबसे ज़रूरी जानकारी है। PDF बनाने से पहले इन्हें एक बार और पढ़ लें।',
    kn: 'ಇವು ಅತ್ಯಂತ ಮುಖ್ಯ ವಿವರಗಳು. PDF ರಚಿಸುವ ಮೊದಲು ಒಮ್ಮೆ ಮತ್ತೆ ಓದಿ.',
  },
  finalConsent: {
    en: 'I have reviewed every value. It is correct, and I want Vaani to generate the PDF.',
    hi: 'मैंने हर जानकारी जांच ली है। यह सही है, और मैं चाहता/चाहती हूं कि वाणी PDF बनाए।',
    kn: 'ನಾನು ಪ್ರತಿಯೊಂದು ಮಾಹಿತಿಯನ್ನೂ ಪರಿಶೀಲಿಸಿದ್ದೇನೆ. ಅದು ಸರಿಯಾಗಿದೆ, ಮತ್ತು ವಾಣಿ PDF ರಚಿಸಲಿ.',
  },
  noSubmit: {
    en: 'Vaani does not sign or submit anything. You will sign the printed form by hand and submit it yourself.',
    hi: 'वाणी कुछ भी साइन या जमा नहीं करती। आप छपे फ़ॉर्म पर खुद साइन करके जमा करेंगे।',
    kn: 'ವಾಣಿ ಯಾವುದಕ್ಕೂ ಸಹಿ ಹಾಕುವುದಿಲ್ಲ ಅಥವಾ ಸಲ್ಲಿಸುವುದಿಲ್ಲ. ಮುದ್ರಿತ ನಮೂನೆಗೆ ನೀವೇ ಸಹಿ ಹಾಕಿ ಸಲ್ಲಿಸಬೇಕು.',
  },
  generate: { en: 'Generate PDF', hi: 'PDF बनाएं', kn: 'PDF ರಚಿಸಿ' },
  generating: { en: 'Creating PDF…', hi: 'PDF बन रहा है…', kn: 'PDF ರಚಿಸಲಾಗುತ್ತಿದೆ…' },
  doneTitle: { en: 'Your application is ready', hi: 'आपका आवेदन तैयार है', kn: 'ನಿಮ್ಮ ಅರ್ಜಿ ಸಿದ್ಧವಾಗಿದೆ' },
  download: { en: 'Download PDF', hi: 'PDF डाउनलोड करें', kn: 'PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' },
  openPdf: { en: 'Open in new tab', hi: 'नए टैब में खोलें', kn: 'ಹೊಸ ಟ್ಯಾಬ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' },
  nextSteps: { en: 'What to do next', hi: 'आगे क्या करें', kn: 'ಮುಂದೇನು ಮಾಡಬೇಕು' },
  newApp: { en: 'Start a new application', hi: 'नया आवेदन शुरू करें', kn: 'ಹೊಸ ಅರ್ಜಿ ಆರಂಭಿಸಿ' },
  textOnly: { en: 'No {lang} voice is installed on this device, so Vaani will show its replies as text.', hi: 'इस डिवाइस पर {lang} आवाज़ नहीं है, इसलिए वाणी के जवाब लिखे हुए दिखेंगे।', kn: 'ಈ ಸಾಧನದಲ್ಲಿ {lang} ಧ್ವನಿ ಇಲ್ಲ, ಆದ್ದರಿಂದ ವಾಣಿಯ ಉತ್ತರಗಳು ಪಠ್ಯವಾಗಿ ಕಾಣುತ್ತವೆ.' },
  voiceOn: { en: 'Voice replies', hi: 'आवाज़ में जवाब', kn: 'ಧ್ವನಿ ಉತ್ತರ' },
  handsFree: { en: 'Listen automatically after each question', hi: 'हर सवाल के बाद अपने आप सुनें', kn: 'ಪ್ರತಿ ಪ್ರಶ್ನೆಯ ನಂತರ ಸ್ವಯಂ ಆಲಿಸಿ' },
} as const

export type StringKey = keyof typeof S

export function tr(key: StringKey, lang: Lang, vars: Record<string, string> = {}): string {
  const v = S[key][lang] as unknown as string
  return Object.entries(vars).reduce((acc, [k, val]) => acc.replace(`{${k}}`, val), v)
}

export function trList(key: 'steps', lang: Lang): readonly string[] {
  return S[key][lang]
}

export const LANG_META: Record<Lang, { native: string; english: string; sample: string }> = {
  kn: { native: 'ಕನ್ನಡ', english: 'Kannada', sample: 'ನಮಸ್ಕಾರ, ನಾನು ವಾಣಿ. ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡೋಣ.' },
  hi: { native: 'हिन्दी', english: 'Hindi', sample: 'नमस्ते, मैं वाणी हूं। चलिए हिन्दी में बात करते हैं।' },
  en: { native: 'English', english: 'English', sample: "Hello, I'm Vaani. Let's talk in English." },
}
