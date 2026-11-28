import type { Lang, Localized } from './types'

type Tpl = (p: Record<string, string>) => string
type LTpl = Record<Lang, Tpl>

const t = (en: Tpl, hi: Tpl, kn: Tpl): LTpl => ({ en, hi, kn })

export const M = {
  intro: t(
    (p) => `Namaste! I'm Vaani. I'll help you fill the ${p.form} by talking. Tap the microphone or type whenever you're ready to answer, and say "repeat" if you want me to ask again.`,
    (p) => `नमस्ते! मैं वाणी हूं। मैं बातचीत के ज़रिए ${p.form} भरने में आपकी मदद करूंगी। जवाब देने के लिए माइक्रोफ़ोन दबाइए या टाइप कीजिए, और दोबारा सुनने के लिए "फिर से" कहिए।`,
    (p) => `ನಮಸ್ಕಾರ! ನಾನು ವಾಣಿ. ಮಾತನಾಡುತ್ತಲೇ ${p.form} ತುಂಬಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ಉತ್ತರಿಸಲು ಮೈಕ್ರೋಫೋನ್ ಒತ್ತಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ, ಮತ್ತೆ ಕೇಳಲು "ಮತ್ತೊಮ್ಮೆ" ಎನ್ನಿ.`,
  ),
  confirm: t(
    (p) => `I've noted ${p.items}. Is that correct?`,
    (p) => `मैंने लिखा है: ${p.items}। क्या यह सही है?`,
    (p) => `ನಾನು ಹೀಗೆ ಬರೆದುಕೊಂಡಿದ್ದೇನೆ: ${p.items}. ಇದು ಸರಿಯೇ?`,
  ),
  corrected: t(
    (p) => `Updated. ${p.label} is now ${p.value}, replacing ${p.previous}. Is that correct?`,
    (p) => `बदल दिया। ${p.label} अब ${p.value} है, पहले ${p.previous} था। क्या यह सही है?`,
    (p) => `ಬದಲಾಯಿಸಿದೆ. ${p.label} ಈಗ ${p.value}, ಮೊದಲು ${p.previous} ಇತ್ತು. ಇದು ಸರಿಯೇ?`,
  ),
  confirmedNext: t(
    () => `Thank you, confirmed.`,
    () => `धन्यवाद, पक्का हो गया।`,
    () => `ಧನ್ಯವಾದ, ದೃಢೀಕರಿಸಲಾಗಿದೆ.`,
  ),
  rejected: t(
    (p) => `Sorry about that. Please tell me the correct ${p.labels}.`,
    (p) => `माफ़ कीजिए। कृपया सही ${p.labels} बताइए।`,
    (p) => `ಕ್ಷಮಿಸಿ. ದಯವಿಟ್ಟು ಸರಿಯಾದ ${p.labels} ಹೇಳಿ.`,
  ),
  yesOrChange: t(
    () => `Please say "yes" if that is right, or tell me what to change.`,
    () => `अगर सही है तो "हां" कहिए, या बताइए क्या बदलना है।`,
    () => `ಸರಿಯಾಗಿದ್ದರೆ "ಹೌದು" ಎನ್ನಿ, ಇಲ್ಲವಾದರೆ ಏನು ಬದಲಾಯಿಸಬೇಕು ಎಂದು ಹೇಳಿ.`,
  ),
  notUnderstood: t(
    (p) => `I didn't catch the ${p.labels}. Could you say it again, ${p.hint}?`,
    (p) => `मुझे ${p.labels} समझ नहीं आया। क्या आप फिर से बता सकते हैं, ${p.hint}?`,
    (p) => `ನನಗೆ ${p.labels} ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ, ${p.hint}.`,
  ),
  suggestTyping: t(
    () => `If speaking isn't working, you can also type your answer in the box below.`,
    () => `अगर बोलकर नहीं हो रहा, तो नीचे दिए बॉक्स में टाइप भी कर सकते हैं।`,
    () => `ಮಾತಿನಲ್ಲಿ ಕಷ್ಟವಾದರೆ, ಕೆಳಗಿನ ಪೆಟ್ಟಿಗೆಯಲ್ಲಿ ಟೈಪ್ ಕೂಡ ಮಾಡಬಹುದು.`,
  ),
  partial: t(
    (p) => `I still need the ${p.labels}.`,
    (p) => `मुझे अभी ${p.labels} भी चाहिए।`,
    (p) => `ನನಗೆ ಇನ್ನೂ ${p.labels} ಬೇಕು.`,
  ),
  whatToChange: t(
    () => `What would you like to change? For example, "change my income to ninety thousand".`,
    () => `आप क्या बदलना चाहते हैं? जैसे, "मेरी आय नब्बे हजार कर दो"।`,
    () => `ಏನನ್ನು ಬದಲಾಯಿಸಬೇಕು? ಉದಾ., "ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ".`,
  ),
  alreadyNoted: t(
    (p) => `${p.label} is already noted as ${p.value}.`,
    (p) => `${p.label} पहले से ${p.value} लिखा है।`,
    (p) => `${p.label} ಈಗಾಗಲೇ ${p.value} ಎಂದು ದಾಖಲಾಗಿದೆ.`,
  ),
  overwriteConfirmed: t(
    (p) => `${p.label} is already confirmed as ${p.value}. Do you want to change it to ${p.candidate}?`,
    (p) => `${p.label} पहले से ${p.value} पक्का है। क्या आप इसे ${p.candidate} करना चाहते हैं?`,
    (p) => `${p.label} ಈಗಾಗಲೇ ${p.value} ಎಂದು ದೃಢವಾಗಿದೆ. ಇದನ್ನು ${p.candidate} ಗೆ ಬದಲಾಯಿಸಬೇಕೇ?`,
  ),
  smallAmount: t(
    (p) => `I heard ${p.heard}. Did you mean ${p.candidate} per year?`,
    (p) => `मैंने ${p.heard} सुना। क्या आपका मतलब सालाना ${p.candidate} है?`,
    (p) => `ನಾನು ${p.heard} ಎಂದು ಕೇಳಿದೆ. ನಿಮ್ಮ ಅರ್ಥ ವರ್ಷಕ್ಕೆ ${p.candidate} ಆಗಿದೆಯೇ?`,
  ),
  monthlyAmount: t(
    (p) => `That sounds like ${p.heard} per month, which is ${p.candidate} per year. Shall I record ${p.candidate} as the annual income?`,
    (p) => `यह महीने के ${p.heard} लगते हैं, यानी सालाना ${p.candidate}। क्या मैं वार्षिक आय ${p.candidate} लिखूं?`,
    (p) => `ಇದು ತಿಂಗಳಿಗೆ ${p.heard}, ಅಂದರೆ ವರ್ಷಕ್ಕೆ ${p.candidate}. ವಾರ್ಷಿಕ ಆದಾಯವನ್ನು ${p.candidate} ಎಂದು ಬರೆಯಲೇ?`,
  ),
  multipleAmounts: t(
    (p) => `I heard more than one amount: ${p.heard}. Is ${p.candidate} the correct annual income?`,
    (p) => `मैंने एक से ज़्यादा राशि सुनी: ${p.heard}। क्या ${p.candidate} सही वार्षिक आय है?`,
    (p) => `ನಾನು ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಮೊತ್ತ ಕೇಳಿದೆ: ${p.heard}. ${p.candidate} ಸರಿಯಾದ ವಾರ್ಷಿಕ ಆದಾಯವೇ?`,
  ),
  phoneLength: t(
    (p) => `I heard ${p.count} digits: ${p.digits}. A mobile number needs 10 digits starting with 6 to 9. Please say it again.`,
    (p) => `मैंने ${p.count} अंक सुने: ${p.digits}। मोबाइल नंबर में 6 से 9 से शुरू होने वाले 10 अंक होते हैं। कृपया फिर से बताइए।`,
    (p) => `ನಾನು ${p.count} ಅಂಕೆಗಳನ್ನು ಕೇಳಿದೆ: ${p.digits}. ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ 6 ರಿಂದ 9 ರಿಂದ ಆರಂಭವಾಗುವ 10 ಅಂಕೆಗಳು ಬೇಕು. ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.`,
  ),
  missingYear: t(
    () => `Which year were you born in?`,
    () => `आप किस साल में पैदा हुए थे?`,
    () => `ನೀವು ಯಾವ ವರ್ಷದಲ್ಲಿ ಹುಟ್ಟಿದ್ದೀರಿ?`,
  ),
  invalidDate: t(
    (p) => `That doesn't look like a valid date. Please say the day, month and year, ${p.hint}.`,
    (p) => `यह सही तारीख नहीं लगती। कृपया दिन, महीना और साल बताइए, ${p.hint}।`,
    (p) => `ಇದು ಸರಿಯಾದ ದಿನಾಂಕವಾಗಿ ಕಾಣುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ದಿನ, ತಿಂಗಳು ಮತ್ತು ವರ್ಷ ಹೇಳಿ, ${p.hint}.`,
  ),
  semester: t(
    (p) => `Semester ${p.heard} usually means ${p.candidate}. Is that right?`,
    (p) => `सेमेस्टर ${p.heard} का मतलब आमतौर पर ${p.candidate} है। क्या यह सही है?`,
    (p) => `ಸೆಮಿಸ್ಟರ್ ${p.heard} ಎಂದರೆ ಸಾಮಾನ್ಯವಾಗಿ ${p.candidate}. ಇದು ಸರಿಯೇ?`,
  ),
  finalYear: t(
    () => `"Final year" depends on the course. Is it the third, fourth or fifth year?`,
    () => `"अंतिम वर्ष" कोर्स पर निर्भर करता है। क्या यह तीसरा, चौथा या पांचवां वर्ष है?`,
    () => `"ಕೊನೆಯ ವರ್ಷ" ಕೋರ್ಸ್ ಮೇಲೆ ಅವಲಂಬಿತ. ಅದು ಮೂರನೇ, ನಾಲ್ಕನೇ ಅಥವಾ ಐದನೇ ವರ್ಷವೇ?`,
  ),
  lowConfidence: t(
    (p) => `I think you said ${p.label}: ${p.candidate}. Is that right?`,
    (p) => `मुझे लगता है आपने ${p.label}: ${p.candidate} कहा। क्या यह सही है?`,
    (p) => `ನೀವು ${p.label}: ${p.candidate} ಎಂದು ಹೇಳಿದಿರಿ ಅನಿಸುತ್ತದೆ. ಇದು ಸರಿಯೇ?`,
  ),
  invalidValue: t(
    (p) => `${p.error} Please tell me the ${p.label} again.`,
    (p) => `${p.error} कृपया ${p.label} फिर से बताइए।`,
    (p) => `${p.error} ದಯವಿಟ್ಟು ${p.label} ಮತ್ತೆ ಹೇಳಿ.`,
  ),
  requiredNoSkip: t(
    (p) => `${p.label} is required, so I can't skip it.`,
    (p) => `${p.label} ज़रूरी है, इसलिए इसे छोड़ नहीं सकते।`,
    (p) => `${p.label} ಕಡ್ಡಾಯ, ಆದ್ದರಿಂದ ಬಿಡಲು ಸಾಧ್ಯವಿಲ್ಲ.`,
  ),
  skipped: t(
    () => `Okay, skipped.`,
    () => `ठीक है, छोड़ दिया।`,
    () => `ಸರಿ, ಬಿಟ್ಟುಬಿಟ್ಟೆ.`,
  ),
  declined: t(
    () => `The declaration is needed to complete the application. Say "I agree" when you are ready, or review the form first.`,
    () => `आवेदन पूरा करने के लिए घोषणा ज़रूरी है। तैयार हों तो "मैं सहमत हूं" कहिए, या पहले फ़ॉर्म देख लीजिए।`,
    () => `ಅರ್ಜಿ ಪೂರ್ಣಗೊಳಿಸಲು ಘೋಷಣೆ ಅಗತ್ಯ. ಸಿದ್ಧರಾದಾಗ "ನಾನು ಒಪ್ಪುತ್ತೇನೆ" ಎನ್ನಿ, ಅಥವಾ ಮೊದಲು ನಮೂನೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.`,
  ),
  allDone: t(
    () => `That's everything. Please check your application below and confirm the important details.`,
    () => `बस इतना ही। नीचे अपना आवेदन देखिए और ज़रूरी जानकारी की पुष्टि कीजिए।`,
    () => `ಇಷ್ಟೇ. ಕೆಳಗೆ ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಮುಖ್ಯ ವಿವರಗಳನ್ನು ದೃಢೀಕರಿಸಿ.`,
  ),
  reviewUpdated: t(
    () => `Done. The form is updated.`,
    () => `हो गया। फ़ॉर्म अपडेट हो गया है।`,
    () => `ಆಯಿತು. ನಮೂನೆ ನವೀಕರಿಸಲಾಗಿದೆ.`,
  ),
  goingToReview: t(
    () => `Okay, let's review what we have so far.`,
    () => `ठीक है, अब तक की जानकारी देखते हैं।`,
    () => `ಸರಿ, ಇಲ್ಲಿಯವರೆಗಿನ ಮಾಹಿತಿಯನ್ನು ಪರಿಶೀಲಿಸೋಣ.`,
  ),
} satisfies Record<string, LTpl>

export function say(key: keyof typeof M, lang: Lang, params: Record<string, string> = {}): string {
  return M[key][lang](params)
}

export function joinList(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join('')
  const and: Localized = { en: 'and', hi: 'और', kn: 'ಮತ್ತು' }
  return `${items.slice(0, -1).join(', ')} ${and[lang]} ${items[items.length - 1]}`
}
