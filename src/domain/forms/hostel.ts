import type { FormDef } from '../types'
import { scholarshipForm } from './scholarship'

const base = Object.fromEntries(scholarshipForm.fields.map((f) => [f.id, f]))

/**
 * Secondary sample form. It reuses the same field types and dialogue engine
 * with different fields, questions and validation — there is no form-specific
 * code path. Fictional; for demonstration only.
 */
export const hostelForm: FormDef = {
  id: 'hostel-request',
  version: '1',
  title: { en: 'Student Hostel Accommodation Request', hi: 'छात्र छात्रावास आवास अनुरोध', kn: 'ವಿದ್ಯಾರ್ಥಿ ವಸತಿ ನಿಲಯ ಪ್ರವೇಶ ಮನವಿ' },
  subtitle: {
    en: 'Sample request form · for demonstration only',
    hi: 'नमूना अनुरोध पत्र · केवल प्रदर्शन के लिए',
    kn: 'ಮಾದರಿ ಮನವಿ ನಮೂನೆ · ಪ್ರದರ್ಶನಕ್ಕಾಗಿ ಮಾತ್ರ',
  },
  disclaimer: 'SAMPLE FORM — fictional hostel request created for the Vaani prototype. Not an official document.',
  declarationText: {
    en: 'I agree to follow the hostel rules and confirm the details above are correct.',
    hi: 'मैं छात्रावास के नियमों का पालन करने के लिए सहमत हूं और ऊपर दी गई जानकारी सही है।',
    kn: 'ನಾನು ವಸತಿ ನಿಲಯದ ನಿಯಮಗಳನ್ನು ಪಾಲಿಸಲು ಒಪ್ಪುತ್ತೇನೆ ಮತ್ತು ಮೇಲಿನ ವಿವರಗಳು ಸರಿಯಾಗಿವೆ ಎಂದು ದೃಢಪಡಿಸುತ್ತೇನೆ.',
  },
  fields: [
    base.fullName,
    base.institution,
    { ...base.district, id: 'homeDistrict', label: { en: 'Home district', hi: 'गृह जिला', kn: 'ಸ್ವಂತ ಜಿಲ್ಲೆ' } },
    {
      id: 'distanceKm',
      label: { en: 'Distance from home to college (km)', hi: 'घर से कॉलेज की दूरी (किमी)', kn: 'ಮನೆಯಿಂದ ಕಾಲೇಜಿಗೆ ದೂರ (ಕಿ.ಮೀ)' },
      type: 'number',
      required: true,
      validation: { min: 1, max: 3000 },
      cues: ['distance', 'km', 'kilometre', 'kilometer', 'kilometres', 'kilometers', 'doori', 'दूरी', 'किलोमीटर', 'ದೂರ', 'ಕಿಲೋಮೀಟರ್'],
      hint: { en: 'for example, "about 120 kilometres"', hi: 'जैसे, "लगभग 120 किलोमीटर"', kn: 'ಉದಾ., "ಸುಮಾರು 120 ಕಿಲೋಮೀಟರ್"' },
    },
    { ...base.mobile, id: 'guardianMobile', label: { en: "Guardian's mobile number", hi: 'अभिभावक का मोबाइल नंबर', kn: 'ಪೋಷಕರ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ' } },
    {
      id: 'messPreference',
      label: { en: 'Mess preference', hi: 'भोजन पसंद', kn: 'ಊಟದ ಆದ್ಯತೆ' },
      type: 'choice',
      required: true,
      options: [
        { value: 'veg', label: { en: 'Vegetarian', hi: 'शाकाहारी', kn: 'ಸಸ್ಯಾಹಾರಿ' }, cues: ['veg', 'vegetarian', 'pure veg', 'shakahari', 'शाकाहारी', 'वेज', 'ಸಸ್ಯಾಹಾರ', 'ಸಸ್ಯಾಹಾರಿ', 'ವೆಜ್'] },
        { value: 'nonveg', label: { en: 'Non-vegetarian', hi: 'मांसाहारी', kn: 'ಮಾಂಸಾಹಾರಿ' }, cues: ['non veg', 'nonveg', 'non vegetarian', 'mansahari', 'मांसाहारी', 'नॉन वेज', 'ಮಾಂಸಾಹಾರ', 'ಮಾಂಸಾಹಾರಿ', 'ನಾನ್ ವೆಜ್'] },
        { value: 'jain', label: { en: 'Jain', hi: 'जैन', kn: 'ಜೈನ' }, cues: ['jain', 'जैन', 'ಜೈನ'] },
      ],
      cues: ['mess', 'food', 'meal', 'khana', 'खाना', 'भोजन', 'ಊಟ', 'ಆಹಾರ'],
      hint: { en: 'vegetarian, non-vegetarian or Jain', hi: 'शाकाहारी, मांसाहारी या जैन', kn: 'ಸಸ್ಯಾಹಾರಿ, ಮಾಂಸಾಹಾರಿ ಅಥವಾ ಜೈನ' },
    },
    base.declaration,
    base.declarationDate,
  ],
  questions: [
    { id: 'q-name', fields: ['fullName'], prompt: scholarshipForm.questions[0].prompt },
    { id: 'q-institution', fields: ['institution'], prompt: scholarshipForm.questions[2].prompt },
    {
      id: 'q-home',
      fields: ['homeDistrict', 'distanceKm'],
      prompt: {
        en: 'Which district is your home in, and roughly how far is it from your college, in kilometres?',
        hi: 'आपका घर किस जिले में है, और वह कॉलेज से लगभग कितने किलोमीटर दूर है?',
        kn: 'ನಿಮ್ಮ ಮನೆ ಯಾವ ಜಿಲ್ಲೆಯಲ್ಲಿದೆ, ಮತ್ತು ಅದು ಕಾಲೇಜಿನಿಂದ ಸುಮಾರು ಎಷ್ಟು ಕಿಲೋಮೀಟರ್ ದೂರದಲ್ಲಿದೆ?',
      },
    },
    {
      id: 'q-guardian',
      fields: ['guardianMobile'],
      prompt: { en: "What is your parent or guardian's mobile number?", hi: 'आपके माता-पिता या अभिभावक का मोबाइल नंबर क्या है?', kn: 'ನಿಮ್ಮ ಪೋಷಕರ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಯಾವುದು?' },
    },
    {
      id: 'q-mess',
      fields: ['messPreference'],
      prompt: { en: 'Would you like vegetarian, non-vegetarian or Jain meals in the mess?', hi: 'मेस में आपको शाकाहारी, मांसाहारी या जैन भोजन चाहिए?', kn: 'ಮೆಸ್‌ನಲ್ಲಿ ನಿಮಗೆ ಸಸ್ಯಾಹಾರಿ, ಮಾಂಸಾಹಾರಿ ಅಥವಾ ಜೈನ ಊಟ ಬೇಕೇ?' },
    },
    {
      id: 'q-declaration',
      fields: ['declaration'],
      prompt: {
        en: 'Finally: "I agree to follow the hostel rules and confirm the details above are correct." Do you agree?',
        hi: 'आखिर में: "मैं छात्रावास के नियमों का पालन करने के लिए सहमत हूं और ऊपर दी गई जानकारी सही है।" क्या आप सहमत हैं?',
        kn: 'ಕೊನೆಯದಾಗಿ: "ನಾನು ವಸತಿ ನಿಲಯದ ನಿಯಮಗಳನ್ನು ಪಾಲಿಸಲು ಒಪ್ಪುತ್ತೇನೆ ಮತ್ತು ಮೇಲಿನ ವಿವರಗಳು ಸರಿಯಾಗಿವೆ." ನೀವು ಒಪ್ಪುತ್ತೀರಾ?',
      },
    },
  ],
}
