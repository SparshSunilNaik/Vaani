import type { FormDef } from '../types'

/**
 * A clearly fictional sample form. It does not imitate any government
 * scheme; the PDF carries a "sample — not an official document" banner.
 */
export const scholarshipForm: FormDef = {
  id: 'vidya-scholarship',
  version: '1',
  title: {
    en: 'Vidya Merit-cum-Means Scholarship',
    hi: 'विद्या मेरिट-कम-मीन्स छात्रवृत्ति',
    kn: 'ವಿದ್ಯಾ ಪ್ರತಿಭೆ ಮತ್ತು ಆರ್ಥಿಕ ವಿದ್ಯಾರ್ಥಿವೇತನ',
  },
  subtitle: {
    en: 'Sample application form · for demonstration only',
    hi: 'नमूना आवेदन पत्र · केवल प्रदर्शन के लिए',
    kn: 'ಮಾದರಿ ಅರ್ಜಿ ನಮೂನೆ · ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ',
  },
  disclaimer:
    'SAMPLE FORM — fictional scheme created for the Vaani prototype. Not an official document; nothing has been submitted to any authority.',
  declarationText: {
    en: 'I declare that the information given in this application is true to the best of my knowledge.',
    hi: 'मैं घोषणा करता/करती हूं कि इस आवेदन में दी गई जानकारी मेरी जानकारी के अनुसार सत्य है।',
    kn: 'ಈ ಅರ್ಜಿಯಲ್ಲಿ ನೀಡಿರುವ ಮಾಹಿತಿ ನನಗೆ ತಿಳಿದ ಮಟ್ಟಿಗೆ ಸತ್ಯವಾಗಿದೆ ಎಂದು ನಾನು ಘೋಷಿಸುತ್ತೇನೆ.',
  },
  fields: [
    {
      id: 'fullName',
      label: { en: 'Full name', hi: 'पूरा नाम', kn: 'ಪೂರ್ಣ ಹೆಸರು' },
      type: 'name',
      required: true,
      critical: true,
      validation: { minLength: 2, maxLength: 60 },
      cues: ['name', 'full name', 'naam', 'नाम', 'ಹೆಸರು'],
      hint: { en: 'for example, "My name is Ananya Rao"', hi: 'जैसे, "मेरा नाम अनन्या राव है"', kn: 'ಉದಾ., "ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್"' },
    },
    {
      id: 'dateOfBirth',
      label: { en: 'Date of birth', hi: 'जन्म तिथि', kn: 'ಜನ್ಮ ದಿನಾಂಕ' },
      type: 'date',
      required: true,
      critical: true,
      validation: { minAge: 15, maxAge: 40 },
      cues: ['birth', 'date of birth', 'dob', 'born', 'birthday', 'janm', 'janam', 'जन्म', 'जन्मतिथि', 'ಜನ್ಮ', 'ಹುಟ್ಟಿದ', 'ಹುಟ್ಟು'],
      hint: { en: 'for example, "14 August 2006"', hi: 'जैसे, "14 अगस्त 2006"', kn: 'ಉದಾ., "14 ಆಗಸ್ಟ್ 2006"' },
    },
    {
      id: 'institution',
      label: { en: 'College / institution', hi: 'कॉलेज / संस्थान', kn: 'ಕಾಲೇಜು / ಸಂಸ್ಥೆ' },
      type: 'text',
      required: true,
      validation: { minLength: 3, maxLength: 90 },
      cues: ['college', 'institution', 'institute', 'university', 'school', 'कॉलेज', 'कालेज', 'संस्थान', 'विश्वविद्यालय', 'ಕಾಲೇಜು', 'ಕಾಲೇಜ್', 'ಸಂಸ್ಥೆ', 'ವಿಶ್ವವಿದ್ಯಾಲಯ'],
      hint: { en: 'the full name of your college', hi: 'अपने कॉलेज का पूरा नाम', kn: 'ನಿಮ್ಮ ಕಾಲೇಜಿನ ಪೂರ್ಣ ಹೆಸರು' },
    },
    {
      id: 'course',
      label: { en: 'Course of study', hi: 'पाठ्यक्रम', kn: 'ಕೋರ್ಸ್' },
      type: 'text',
      required: true,
      validation: { minLength: 2, maxLength: 60 },
      cues: ['course', 'degree', 'branch', 'stream', 'कोर्स', 'डिग्री', 'पाठ्यक्रम', 'ಕೋರ್ಸ್', 'ಪದವಿ'],
      hint: { en: 'for example, "B.Com"', hi: 'जैसे, "बी.कॉम"', kn: 'ಉದಾ., "ಬಿ.ಕಾಂ"' },
    },
    {
      id: 'yearOfStudy',
      label: { en: 'Year of study', hi: 'अध्ययन वर्ष', kn: 'ಅಧ್ಯಯನದ ವರ್ಷ' },
      type: 'year',
      required: true,
      validation: { min: 1, max: 5 },
      cues: ['year of study', 'semester', 'sem', 'year', 'saal', 'varsh', 'वर्ष', 'साल', 'ವರ್ಷ', 'ಸೆಮಿಸ್ಟರ್'],
      hint: { en: 'for example, "second year"', hi: 'जैसे, "दूसरा साल"', kn: 'ಉದಾ., "ಎರಡನೇ ವರ್ಷ"' },
    },
    {
      id: 'guardianOccupation',
      label: { en: 'Parent / guardian occupation', hi: 'माता-पिता / अभिभावक का व्यवसाय', kn: 'ಪೋಷಕರ ಉದ್ಯೋಗ' },
      type: 'occupation',
      required: true,
      cues: ['occupation', 'job', 'profession', 'work', 'works', 'father', 'mother', 'parent', 'guardian', 'papa', 'pita', 'kaam', 'pesha', 'व्यवसाय', 'पेशा', 'काम', 'पिता', 'पापा', 'माता', 'ಉದ್ಯೋಗ', 'ಕೆಲಸ', 'ತಂದೆ', 'ತಾಯಿ', 'ಅಪ್ಪ', 'ಅಮ್ಮ'],
      hint: { en: 'for example, "My father is a farmer"', hi: 'जैसे, "मेरे पापा किसान हैं"', kn: 'ಉದಾ., "ನಮ್ಮ ತಂದೆ ರೈತರು"' },
    },
    {
      id: 'annualIncome',
      label: { en: 'Annual family income', hi: 'वार्षिक पारिवारिक आय', kn: 'ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ' },
      type: 'money',
      required: true,
      critical: true,
      validation: { min: 0, max: 100000000 },
      cues: ['income', 'family income', 'annual income', 'salary', 'earning', 'earnings', 'earn', 'aay', 'aamdani', 'kamai', 'आय', 'आमदनी', 'कमाई', 'इनकम', 'ಆದಾಯ', 'ಇನ್ಕಮ್', 'ಇನ್‌ಕಮ್', 'ಸಂಪಾದನೆ', 'ವರಮಾನ'],
      hint: { en: 'for example, "eighty thousand rupees a year"', hi: 'जैसे, "अस्सी हजार रुपये सालाना"', kn: 'ಉದಾ., "ವರ್ಷಕ್ಕೆ ಎಂಬತ್ತು ಸಾವಿರ ರೂಪಾಯಿ"' },
    },
    {
      id: 'district',
      label: { en: 'Residential district', hi: 'निवास जिला', kn: 'ವಾಸಸ್ಥಳದ ಜಿಲ್ಲೆ' },
      type: 'district',
      required: true,
      cues: ['district', 'live', 'living', 'reside', 'jilla', 'zila', 'zilla', 'जिला', 'जिले', 'ಜಿಲ್ಲೆ', 'ಊರು'],
      hint: { en: 'for example, "Dharwad"', hi: 'जैसे, "धारवाड़"', kn: 'ಉದಾ., "ಧಾರವಾಡ"' },
    },
    {
      id: 'mobile',
      label: { en: 'Mobile number', hi: 'मोबाइल नंबर', kn: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' },
      type: 'phone',
      required: true,
      critical: true,
      validation: { pattern: '^[6-9]\\d{9}$' },
      cues: ['mobile', 'phone', 'phone number', 'mobile number', 'contact', 'number', 'फोन', 'मोबाइल', 'नंबर', 'ಮೊಬೈಲ್', 'ಫೋನ್', 'ಸಂಖ್ಯೆ', 'ನಂಬರ್'],
      hint: { en: 'ten digits, for example "nine eight four five…"', hi: 'दस अंक, जैसे "नौ आठ चार पांच…"', kn: 'ಹತ್ತು ಅಂಕೆಗಳು, ಉದಾ. "ಒಂಬತ್ತು ಎಂಟು ನಾಲ್ಕು…"' },
    },
    {
      id: 'email',
      label: { en: 'Email (optional)', hi: 'ईमेल (वैकल्पिक)', kn: 'ಇಮೇಲ್ (ಐಚ್ಛಿಕ)' },
      type: 'email',
      required: false,
      cues: ['email', 'e mail', 'mail', 'ईमेल', 'ಇಮೇಲ್', 'ಈಮೇಲ್'],
      hint: { en: 'for example, "ananya dot rao at gmail dot com"', hi: 'जैसे, "ananya dot rao at gmail dot com"', kn: 'ಉದಾ., "ananya dot rao at gmail dot com"' },
    },
    {
      id: 'declaration',
      label: { en: 'Declaration', hi: 'घोषणा', kn: 'ಘೋಷಣೆ' },
      type: 'consent',
      required: true,
      critical: true,
      cues: ['declaration', 'declare', 'घोषणा', 'ಘೋಷಣೆ'],
      hint: { en: 'say "I agree" to accept', hi: 'स्वीकार करने के लिए "मैं सहमत हूं" कहें', kn: 'ಒಪ್ಪಲು "ನಾನು ಒಪ್ಪುತ್ತೇನೆ" ಎಂದು ಹೇಳಿ' },
    },
    {
      id: 'declarationDate',
      label: { en: 'Date of declaration', hi: 'घोषणा की तिथि', kn: 'ಘೋಷಣೆಯ ದಿನಾಂಕ' },
      type: 'date',
      required: true,
      systemDefault: 'today',
      cues: ['declaration date', 'date of declaration'],
      hint: { en: "today's date", hi: 'आज की तारीख', kn: 'ಇಂದಿನ ದಿನಾಂಕ' },
    },
  ],
  questions: [
    {
      id: 'q-name',
      fields: ['fullName'],
      prompt: {
        en: "Let's begin. What is your full name, as it appears in your college records?",
        hi: 'चलिए शुरू करते हैं। आपका पूरा नाम क्या है, जैसा कॉलेज के रिकॉर्ड में लिखा है?',
        kn: 'ಪ್ರಾರಂಭಿಸೋಣ. ಕಾಲೇಜಿನ ದಾಖಲೆಗಳಲ್ಲಿರುವಂತೆ ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಏನು?',
      },
    },
    {
      id: 'q-dob',
      fields: ['dateOfBirth'],
      prompt: { en: 'What is your date of birth?', hi: 'आपकी जन्म तिथि क्या है?', kn: 'ನಿಮ್ಮ ಜನ್ಮ ದಿನಾಂಕ ಯಾವುದು?' },
    },
    {
      id: 'q-institution',
      fields: ['institution'],
      prompt: {
        en: 'Which college or institution are you studying at?',
        hi: 'आप किस कॉलेज या संस्थान में पढ़ते हैं?',
        kn: 'ನೀವು ಯಾವ ಕಾಲೇಜು ಅಥವಾ ಸಂಸ್ಥೆಯಲ್ಲಿ ಓದುತ್ತಿದ್ದೀರಿ?',
      },
    },
    {
      id: 'q-course',
      fields: ['course', 'yearOfStudy'],
      prompt: {
        en: 'What course are you studying, and which year are you in?',
        hi: 'आप कौन सा कोर्स कर रहे हैं, और किस साल में हैं?',
        kn: 'ನೀವು ಯಾವ ಕೋರ್ಸ್ ಓದುತ್ತಿದ್ದೀರಿ, ಮತ್ತು ಎಷ್ಟನೇ ವರ್ಷದಲ್ಲಿದ್ದೀರಿ?',
      },
    },
    {
      id: 'q-family',
      fields: ['guardianOccupation', 'annualIncome'],
      prompt: {
        en: "What is your parent's occupation, and what is your annual family income?",
        hi: 'आपके माता-पिता क्या काम करते हैं, और आपके परिवार की सालाना आय कितनी है?',
        kn: 'ನಿಮ್ಮ ಪೋಷಕರ ಉದ್ಯೋಗ ಏನು, ಮತ್ತು ನಿಮ್ಮ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ಎಷ್ಟು?',
      },
    },
    {
      id: 'q-district',
      fields: ['district'],
      prompt: { en: 'Which district do you live in?', hi: 'आप किस जिले में रहते हैं?', kn: 'ನೀವು ಯಾವ ಜಿಲ್ಲೆಯಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ?' },
    },
    {
      id: 'q-mobile',
      fields: ['mobile'],
      prompt: {
        en: 'What mobile number can the scholarship office reach you on?',
        hi: 'छात्रवृत्ति कार्यालय आपसे किस मोबाइल नंबर पर संपर्क कर सकता है?',
        kn: 'ವಿದ್ಯಾರ್ಥಿವೇತನ ಕಚೇರಿ ನಿಮ್ಮನ್ನು ಯಾವ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಲ್ಲಿ ಸಂಪರ್ಕಿಸಬಹುದು?',
      },
    },
    {
      id: 'q-email',
      fields: ['email'],
      prompt: {
        en: 'Do you have an email address? You can also say "skip".',
        hi: 'क्या आपका कोई ईमेल पता है? आप "छोड़ दो" भी कह सकते हैं।',
        kn: 'ನಿಮಗೆ ಇಮೇಲ್ ವಿಳಾಸ ಇದೆಯೇ? ಬೇಡವಾದರೆ "ಬಿಟ್ಟುಬಿಡಿ" ಎನ್ನಿ.',
      },
    },
    {
      id: 'q-declaration',
      fields: ['declaration'],
      prompt: {
        en: 'Last step, the declaration: "I declare that the information given in this application is true to the best of my knowledge." Do you agree?',
        hi: 'आखिरी कदम, घोषणा: "मैं घोषणा करता/करती हूं कि इस आवेदन में दी गई जानकारी मेरी जानकारी के अनुसार सत्य है।" क्या आप सहमत हैं?',
        kn: 'ಕೊನೆಯ ಹಂತ, ಘೋಷಣೆ: "ಈ ಅರ್ಜಿಯಲ್ಲಿ ನೀಡಿರುವ ಮಾಹಿತಿ ನನಗೆ ತಿಳಿದ ಮಟ್ಟಿಗೆ ಸತ್ಯವಾಗಿದೆ ಎಂದು ನಾನು ಘೋಷಿಸುತ್ತೇನೆ." ನೀವು ಒಪ್ಪುತ್ತೀರಾ?',
      },
    },
  ],
}
