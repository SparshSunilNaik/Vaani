import type { FieldDef, Lang } from './types'

const LOCALE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }

export function formatMoney(v: string | number): string {
  const n = Number(v)
  return '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n)
}

export function formatDate(iso: string, lang: Lang = 'en'): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  )
}

export function formatPhone(v: string): string {
  return /^\d{10}$/.test(v) ? `${v.slice(0, 5)} ${v.slice(5)}` : v
}

const ORD: Record<Lang, string[]> = {
  en: ['', '1st year', '2nd year', '3rd year', '4th year', '5th year'],
  hi: ['', 'पहला वर्ष', 'दूसरा वर्ष', 'तीसरा वर्ष', 'चौथा वर्ष', 'पांचवां वर्ष'],
  kn: ['', 'ಮೊದಲ ವರ್ಷ', 'ಎರಡನೇ ವರ್ಷ', 'ಮೂರನೇ ವರ್ಷ', 'ನಾಲ್ಕನೇ ವರ್ಷ', 'ಐದನೇ ವರ್ಷ'],
}

const OCC_LOCAL: Record<string, { hi: string; kn: string }> = {
  Farmer: { hi: 'किसान', kn: 'ರೈತ' },
  'Daily-wage labourer': { hi: 'दिहाड़ी मजदूर', kn: 'ಕೂಲಿ ಕಾರ್ಮಿಕ' },
  Teacher: { hi: 'शिक्षक', kn: 'ಶಿಕ್ಷಕ' },
  Driver: { hi: 'ड्राइवर', kn: 'ಚಾಲಕ' },
  'Auto-rickshaw driver': { hi: 'ऑटो चालक', kn: 'ಆಟೋ ಚಾಲಕ' },
  Shopkeeper: { hi: 'दुकानदार', kn: 'ಅಂಗಡಿ ವ್ಯಾಪಾರಿ' },
  'Small business': { hi: 'छोटा व्यापार', kn: 'ಸಣ್ಣ ವ್ಯಾಪಾರ' },
  Tailor: { hi: 'दर्जी', kn: 'ದರ್ಜಿ' },
  Homemaker: { hi: 'गृहिणी', kn: 'ಗೃಹಿಣಿ' },
  'Government employee': { hi: 'सरकारी कर्मचारी', kn: 'ಸರ್ಕಾರಿ ನೌಕರ' },
  'Private-sector employee': { hi: 'निजी क्षेत्र कर्मचारी', kn: 'ಖಾಸಗಿ ಉದ್ಯೋಗಿ' },
  Weaver: { hi: 'बुनकर', kn: 'ನೇಕಾರ' },
  Fisher: { hi: 'मछुआरा', kn: 'ಮೀನುಗಾರ' },
  Carpenter: { hi: 'बढ़ई', kn: 'ಬಡಗಿ' },
  'Construction worker': { hi: 'निर्माण मजदूर', kn: 'ಕಟ್ಟಡ ಕಾರ್ಮಿಕ' },
  Electrician: { hi: 'इलेक्ट्रीशियन', kn: 'ಎಲೆಕ್ಟ್ರಿಷಿಯನ್' },
  Mechanic: { hi: 'मैकेनिक', kn: 'ಮೆಕ್ಯಾನಿಕ್' },
  Nurse: { hi: 'नर्स', kn: 'ನರ್ಸ್' },
  Retired: { hi: 'सेवानिवृत्त', kn: 'ನಿವೃತ್ತ' },
  Father: { hi: 'पिता', kn: 'ತಂದೆ' },
  Mother: { hi: 'माता', kn: 'ತಾಯಿ' },
  Guardian: { hi: 'अभिभावक', kn: 'ಪೋಷಕ' },
}

function localOcc(v: string, lang: Lang): string {
  if (lang === 'en') return v
  const m = v.match(/^(.*?) \((.*)\)$/)
  const occ = m ? m[1] : v
  const rel = m ? m[2] : null
  const o = OCC_LOCAL[occ]?.[lang] ?? occ
  const r = rel ? OCC_LOCAL[rel]?.[lang] ?? rel : null
  return r ? `${o} (${r})` : o
}

/** Human-readable value. `lang` controls spoken/visual localisation; PDF uses 'en'. */
export function formatValue(field: FieldDef, value: string | null, lang: Lang = 'en'): string {
  if (value === null || value === '') return ''
  switch (field.type) {
    case 'money':
      return formatMoney(value)
    case 'date':
      return formatDate(value, lang)
    case 'phone':
      return formatPhone(value)
    case 'year':
      return ORD[lang][Number(value)] ?? value
    case 'consent':
      return value === 'agreed' ? { en: 'Agreed', hi: 'सहमत', kn: 'ಒಪ್ಪಿಗೆ ನೀಡಲಾಗಿದೆ' }[lang] : value
    case 'occupation':
      return localOcc(value, lang)
    case 'choice': {
      const o = field.options?.find((x) => x.value === value)
      return o ? o.label[lang] : value
    }
    default:
      return value
  }
}
