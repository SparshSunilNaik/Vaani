import { describe, expect, it } from 'vitest'
import { parseAmounts, parseDigitString, parseYear } from './numbers'
import { parseDate } from './dates'
import { extractField } from './extract'
import { scholarshipForm } from '../domain/forms'

const field = (id: string) => scholarshipForm.fields.find((f) => f.id === id)!
const ex = (id: string, text: string, expected = true, correction = false) => extractField(field(id), text, { expected, correction })
const amount = (t: string) => parseAmounts(t).map((s) => s.value)

describe('number grammar', () => {
  it.each([
    ['eighty thousand', 80000],
    ['ninety thousand', 90000],
    ['one lakh twenty thousand', 120000],
    ['2 lakh 50 thousand', 250000],
    ['1.5 lakh', 150000],
    ['one point two lakh', 120000],
    ['80k', 80000],
    ['₹80,000', 80000],
    ['Rs. 1,20,000', 120000],
    ['eighty five thousand', 85000],
    ['five hundred twenty', 520],
    ['assi hazaar', 80000],
    ['अस्सी हज़ार', 80000],
    ['80 हजार', 80000],
    ['ek lakh bees hazaar', 120000],
    ['dedh lakh', 150000],
    ['saade teen lakh', 350000],
    ['ಎಂಬತ್ತು ಸಾವಿರ', 80000],
    ['ತೊಂಬತ್ತು ಸಾವಿರ', 90000],
    ['ಒಂದು ಲಕ್ಷದ ಇಪ್ಪತ್ತು ಸಾವಿರ', 120000],
    ['ಇಪ್ಪತ್ತೈದು ಸಾವಿರ', 25000],
    ['ಒಂದೂವರೆ ಲಕ್ಷ', 150000],
    ['೮೦ ಸಾವಿರ', 80000],
    ['८० हजार', 80000],
  ])('%s → %d', (text, value) => {
    expect(amount(text)).toContain(value)
  })

  it('reads spoken digit strings for phone numbers', () => {
    expect(parseDigitString('nine eight four five zero one two three four five')).toBe('9845012345')
    expect(parseDigitString('98450 double one 2345')).toBe('98450112345')
    expect(parseDigitString('नौ आठ चार पांच शून्य एक दो तीन चार पांच')).toBe('9845012345')
    expect(parseDigitString('ಒಂಬತ್ತು ಎಂಟು ನಾಲ್ಕು ಐದು ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು')).toBe('9845012345')
    expect(parseDigitString('ninety eight forty five')).toBe('9845')
  })

  it('reads spoken years', () => {
    expect(parseYear('two thousand five')).toBe(2005)
    expect(parseYear('nineteen ninety nine')).toBe(1999)
    expect(parseYear('twenty oh six')).toBe(2006)
    expect(parseYear('do hazaar chhah')).toBe(2006)
    expect(parseYear('2006')).toBe(2006)
  })
})

describe('dates', () => {
  it.each([
    ['14 August 2006', '2006-08-14'],
    ['14th of August, 2006', '2006-08-14'],
    ['August 14 2006', '2006-08-14'],
    ['14/08/2006', '2006-08-14'],
    ['fourteen august two thousand six', '2006-08-14'],
    ['14 अगस्त 2006', '2006-08-14'],
    ['चौदह अगस्त दो हजार छह', '2006-08-14'],
    ['14 ಆಗಸ್ಟ್ 2006', '2006-08-14'],
    ['twenty first march two thousand five', '2005-03-21'],
  ])('%s → %s', (text, iso) => {
    expect(parseDate(text)?.iso).toBe(iso)
  })
  it('flags a missing year', () => {
    expect(parseDate('14 August')?.problem).toBe('missing_year')
  })
  it('rejects impossible dates', () => {
    expect(parseDate('31 February 2006')?.problem).toBe('invalid')
  })
})

describe('field extraction', () => {
  it('extracts names in three languages', () => {
    expect(ex('fullName', 'My name is ananya rao')?.value).toBe('Ananya Rao')
    expect(ex('fullName', 'mera naam Ananya Rao hai')?.value).toBe('Ananya Rao')
    expect(ex('fullName', 'ನನ್ನ ಹೆಸರು ಅನನ್ಯಾ ರಾವ್')?.value).toBe('ಅನನ್ಯಾ ರಾವ್')
    expect(ex('fullName', 'मेरा नाम अनन्या राव है')?.value).toBe('अनन्या राव')
  })
  it('does not store a framing phrase alone when the recogniser cut off the name', () => {
    // Observed with real Chrome kn-IN recognition: "ನನ್ನ ಹೆಸರು" (my name) with the name itself missing.
    expect(ex('fullName', 'ನನ್ನ ಹೆಸರು')).toBeNull()
    expect(ex('fullName', 'my name is')).toBeNull()
    expect(ex('fullName', 'मेरा नाम')).toBeNull()
  })
  it('handles transcript quirks observed from Smallest.ai Pulse', () => {
    expect(ex('fullName', 'ನನ್ನ ಹೆಸರು? ಅನನ್ಯ ರಾವ್')?.value).toBe('ಅನನ್ಯ ರಾವ್')
    expect(ex('guardianOccupation', 'My father is a farm')?.value).toBe('Farmer (Father)')
    expect(ex('annualIncome', 'ನಮ್ಮ ತಂದೆ ರೈತರು ವಾರ್ಷಿಕ ಆದಾಯ 80,000 ರೂಪಾಯಿಯಿ.')?.value).toBe('80000')
    expect(ex('annualIncome', 'ಆದಾಯವನ್ನು 90,000ಕ್ಕೆ ಬದಲಾಯಿಸಿ.', false, true)?.value).toBe('90000')
    expect(ex('mobile', 'मेरा mobile number है नौ आठ चार पांच शून्य एक दो तीन चार पांच')?.value).toBe('9845012345')
    expect(ex('mobile', 'ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ 98450123.')?.clarify).toBe('phone_length')
  })
  it('drops sentence punctuation that some recognisers add', () => {
    expect(ex('fullName', 'My name is Ananya Rao.')?.value).toBe('Ananya Rao')
    expect(ex('fullName', 'मेरा नाम अनन्या राव है।')?.value).toBe('अनन्या राव')
  })
  it('does not treat a bare "yes" as a name', () => {
    expect(ex('fullName', 'yes', false, true)).toBeNull()
  })
  it('extracts occupation with relation from code-mixed speech', () => {
    expect(ex('guardianOccupation', 'My father is a farmer')?.value).toBe('Farmer (Father)')
    expect(ex('guardianOccupation', 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand')?.value).toBe('Farmer (Father)')
    expect(ex('guardianOccupation', 'Mere papa farmer hain, annual income assi hazaar')?.value).toBe('Farmer (Father)')
    expect(ex('guardianOccupation', 'मेरे पापा किसान हैं')?.value).toBe('Farmer (Father)')
    expect(ex('guardianOccupation', 'ಅಮ್ಮ ಟೀಚರ್')?.value).toBe('Teacher (Mother)')
  })
  it('extracts income from code-mixed speech', () => {
    expect(ex('annualIncome', 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand')?.value).toBe('80000')
    expect(ex('annualIncome', 'Mere papa farmer hain, annual income assi hazaar')?.value).toBe('80000')
    expect(ex('annualIncome', 'our annual family income is eighty thousand')?.value).toBe('80000')
  })
  it('asks for clarification on a suspiciously small amount', () => {
    const r = ex('annualIncome', 'income is eighty')
    expect(r?.clarify).toBe('small_amount')
    expect(r?.value).toBe('80000')
  })
  it('converts a monthly income and asks to confirm', () => {
    const r = ex('annualIncome', 'my father earns ten thousand per month')
    expect(r?.clarify).toBe('monthly_amount')
    expect(r?.value).toBe('120000')
  })
  it('flags conflicting amounts', () => {
    expect(ex('annualIncome', 'fifty thousand or sixty thousand')?.clarify).toBe('multiple_amounts')
  })
  it('parses phone numbers and flags wrong length', () => {
    expect(ex('mobile', 'my number is 98450 12345')?.value).toBe('9845012345')
    expect(ex('mobile', '+91 98450 12345')?.value).toBe('9845012345')
    expect(ex('mobile', 'nine eight four five zero one two three four')?.clarify).toBe('phone_length')
  })
  it('parses spoken email', () => {
    expect(ex('email', 'ananya dot rao at gmail dot com')?.value).toBe('ananya.rao@gmail.com')
    expect(ex('email', 'ananya rao 06 at the rate gmail dot com')?.value).toBe('ananyarao06@gmail.com')
  })
  it('normalises districts across scripts', () => {
    expect(ex('district', 'I live in Dharwad district')?.value).toBe('Dharwad')
    expect(ex('district', 'ನಾನು ಧಾರವಾಡ ಜಿಲ್ಲೆಯಲ್ಲಿ ವಾಸಿಸುತ್ತೇನೆ')?.value).toBe('Dharwad')
    expect(ex('district', 'main belgaum mein rehta hoon')?.value).toBe('Belagavi')
  })
  it('parses course and year', () => {
    expect(ex('course', 'I am doing B.Com second year')?.value).toBe('B.Com')
    expect(ex('yearOfStudy', 'I am doing B.Com second year')?.value).toBe('2')
    expect(ex('course', 'BSc computer science, 3rd year')?.value).toBe('B.Sc (Computer Science)')
    expect(ex('yearOfStudy', 'BSc computer science, 3rd year')?.value).toBe('3')
    expect(ex('yearOfStudy', 'बी कॉम दूसरा साल')?.value).toBe('2')
    expect(ex('yearOfStudy', 'ಬಿಕಾಂ ಎರಡನೇ ವರ್ಷ')?.value).toBe('2')
    expect(ex('yearOfStudy', 'fifth semester')?.clarify).toBe('semester')
    expect(ex('yearOfStudy', 'final year')?.clarify).toBe('final_year')
  })
  it('does not invent a course from an unrelated "be"', () => {
    expect(ex('course', 'I want to be a teacher', false)).toBeNull()
  })
  it('accepts consent only when asked', () => {
    expect(ex('declaration', 'I agree')?.value).toBe('agreed')
    expect(ex('declaration', 'ನಾನು ಒಪ್ಪುತ್ತೇನೆ')?.value).toBe('agreed')
    expect(ex('declaration', 'मैं सहमत हूं')?.value).toBe('agreed')
    expect(ex('declaration', 'I agree', false)).toBeNull()
    expect(ex('declaration', 'no I do not agree')).toBeNull()
  })
})
