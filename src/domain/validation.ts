import type { FieldDef, Lang, Localized } from './types'
import { ageOn, isValidDate } from '../nlu/dates'

export type ErrorCode = 'required' | 'too_short' | 'too_long' | 'invalid_date' | 'age_range' | 'invalid_phone' | 'invalid_email' | 'out_of_range' | 'invalid_year' | 'future_date'

export function validateValue(field: FieldDef, value: string | null, today = new Date()): ErrorCode[] {
  if (value === null || value === '') return field.required ? ['required'] : []
  const v = field.validation ?? {}
  const errs: ErrorCode[] = []
  switch (field.type) {
    case 'name':
    case 'text':
      if (v.minLength && value.trim().length < v.minLength) errs.push('too_short')
      if (v.maxLength && value.trim().length > v.maxLength) errs.push('too_long')
      break
    case 'date': {
      const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)
      if (!m || !isValidDate(+m[1], +m[2], +m[3])) {
        errs.push('invalid_date')
        break
      }
      if (v.minAge !== undefined || v.maxAge !== undefined) {
        const age = ageOn(value, today)
        if (age < (v.minAge ?? 0) || age > (v.maxAge ?? 200)) errs.push('age_range')
      }
      break
    }
    case 'money':
    case 'number': {
      const n = Number(value)
      if (!Number.isFinite(n) || (v.min !== undefined && n < v.min) || (v.max !== undefined && n > v.max)) errs.push('out_of_range')
      break
    }
    case 'phone':
      if (!/^[6-9]\d{9}$/.test(value)) errs.push('invalid_phone')
      break
    case 'email':
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value)) errs.push('invalid_email')
      break
    case 'year': {
      const n = Number(value)
      if (!Number.isInteger(n) || n < (v.min ?? 1) || n > (v.max ?? 5)) errs.push('invalid_year')
      break
    }
    case 'consent':
      if (value !== 'agreed') errs.push('required')
      break
  }
  return errs
}

export const ERROR_TEXT: Record<ErrorCode, Localized> = {
  required: { en: 'This is required.', hi: 'यह आवश्यक है।', kn: 'ಇದು ಕಡ್ಡಾಯ.' },
  too_short: { en: 'This looks too short.', hi: 'यह बहुत छोटा लगता है।', kn: 'ಇದು ತುಂಬಾ ಚಿಕ್ಕದಾಗಿದೆ.' },
  too_long: { en: 'This looks too long.', hi: 'यह बहुत लंबा है।', kn: 'ಇದು ತುಂಬಾ ಉದ್ದವಾಗಿದೆ.' },
  invalid_date: { en: 'That is not a valid date.', hi: 'यह मान्य तारीख नहीं है।', kn: 'ಇದು ಸರಿಯಾದ ದಿನಾಂಕವಲ್ಲ.' },
  age_range: {
    en: 'The applicant must be between 15 and 40 years old.',
    hi: 'आवेदक की आयु 15 से 40 वर्ष के बीच होनी चाहिए।',
    kn: 'ಅರ್ಜಿದಾರರ ವಯಸ್ಸು 15 ರಿಂದ 40 ವರ್ಷಗಳ ನಡುವೆ ಇರಬೇಕು.',
  },
  invalid_phone: {
    en: 'A mobile number has 10 digits and starts with 6, 7, 8 or 9.',
    hi: 'मोबाइल नंबर 10 अंकों का होता है और 6, 7, 8 या 9 से शुरू होता है।',
    kn: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ 10 ಅಂಕೆಗಳದ್ದು ಮತ್ತು 6, 7, 8 ಅಥವಾ 9 ರಿಂದ ಆರಂಭವಾಗುತ್ತದೆ.',
  },
  invalid_email: { en: 'That email address does not look complete.', hi: 'यह ईमेल पता पूरा नहीं लगता।', kn: 'ಈ ಇಮೇಲ್ ವಿಳಾಸ ಪೂರ್ಣವಾಗಿಲ್ಲ.' },
  out_of_range: { en: 'That amount is outside the accepted range.', hi: 'यह राशि स्वीकार्य सीमा से बाहर है।', kn: 'ಈ ಮೊತ್ತ ಸ್ವೀಕಾರಾರ್ಹ ಮಿತಿಯ ಹೊರಗಿದೆ.' },
  invalid_year: { en: 'Year of study should be between 1 and 5.', hi: 'अध्ययन वर्ष 1 से 5 के बीच होना चाहिए।', kn: 'ಅಧ್ಯಯನದ ವರ್ಷ 1 ರಿಂದ 5 ರ ನಡುವೆ ಇರಬೇಕು.' },
  future_date: { en: 'That date is in the future.', hi: 'यह तारीख भविष्य की है।', kn: 'ಈ ದಿನಾಂಕ ಭವಿಷ್ಯದ್ದು.' },
}

export function errorText(code: string, lang: Lang): string {
  return (ERROR_TEXT as Record<string, Localized>)[code]?.[lang] ?? code
}
