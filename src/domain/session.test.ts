import { describe, expect, it } from 'vitest'
import { newSession, reduce, readiness, canTransition, type Session, type Event } from './session'
import { scholarshipForm } from './forms'

const NOW = Date.UTC(2026, 10, 28, 10, 0, 0)
const run = (s: Session, ...events: Event[]) => events.reduce(reduce, s)
const say = (s: Session, text: string) => reduce(s, { type: 'UTTERANCE', text, source: 'simulated', now: NOW })
const lastVaani = (s: Session) => [...s.transcript].reverse().find((t) => t.role === 'vaani')!.text

function started(lang: 'en' | 'hi' | 'kn' = 'en') {
  return run(
    newSession(),
    { type: 'START' },
    { type: 'CHOOSE_LANGUAGE', lang },
    { type: 'CHOOSE_FORM', formId: scholarshipForm.id },
    { type: 'BEGIN_INTERVIEW', now: NOW },
  )
}

function answerAll(s: Session) {
  s = say(say(s, 'My name is Ananya Rao'), 'yes')
  s = say(say(s, '14 August 2006'), 'yes')
  s = say(say(s, 'I study at Government First Grade College Dharwad'), 'yes')
  s = say(say(s, 'B.Com second year'), 'yes')
  s = say(say(s, 'My father is a farmer, and our annual family income is eighty thousand'), 'yes')
  s = say(say(s, 'Dharwad'), 'yes')
  s = say(say(s, '98450 12345'), 'yes')
  s = say(s, 'skip')
  s = say(say(s, 'I agree'), 'yes')
  return s
}

describe('state machine', () => {
  it('initialises every field as unanswered', () => {
    const s = started()
    expect(s.stage).toBe('interview')
    expect(Object.values(s.fields)).toHaveLength(scholarshipForm.fields.length)
    expect(Object.values(s.fields).every((f) => f.status === 'unanswered' && f.value === null)).toBe(true)
  })
  it('has explicit, restricted transitions', () => {
    expect(canTransition('start', 'language')).toBe(true)
    expect(canTransition('start', 'export')).toBe(false)
    expect(canTransition('interview', 'export')).toBe(false)
    expect(canTransition('confirmation', 'export')).toBe(true)
  })
  it('ignores events that are invalid for the current stage', () => {
    const s = started()
    expect(reduce(s, { type: 'EXPORTED', now: NOW })).toBe(s)
    expect(reduce(s, { type: 'PROCEED_TO_CONFIRMATION' })).toBe(s)
  })
  it('introduces itself and asks the first question', () => {
    const s = started()
    expect(s.transcript.map((t) => t.text).join(' ')).toMatch(/I'm Vaani/)
    expect(lastVaani(s)).toMatch(/full name/)
  })
})

describe('interview dialogue', () => {
  it('fills two fields from one answer, provisionally, then confirms', () => {
    let s = started()
    s = say(say(s, 'My name is Ananya Rao'), 'yes')
    s = say(say(s, '14 August 2006'), 'yes')
    s = say(say(s, 'Government First Grade College, Dharwad'), 'yes')
    s = say(say(s, 'B.Com, second year'), 'yes')
    s = say(s, 'My father is a farmer, and our annual family income is eighty thousand.')
    expect(s.fields.guardianOccupation).toMatchObject({ value: 'Farmer (Father)', status: 'provisional' })
    expect(s.fields.annualIncome).toMatchObject({ value: '80000', status: 'provisional' })
    expect(s.fields.annualIncome.provenance).toMatchObject({ kind: 'speech' })
    expect(lastVaani(s)).toContain('₹80,000')
    s = say(s, 'yes')
    expect(s.fields.guardianOccupation.status).toBe('confirmed')
    expect(s.fields.annualIncome.status).toBe('confirmed')
    expect(lastVaani(s)).toMatch(/district/)
  })

  it('applies a spoken correction to only the named field and asks to reconfirm', () => {
    let s = started()
    s = say(say(s, 'My name is Ananya Rao'), 'yes')
    s = say(say(s, '14 August 2006'), 'yes')
    s = say(say(s, 'Government First Grade College, Dharwad'), 'yes')
    s = say(say(s, 'B.Com, second year'), 'yes')
    s = say(say(s, 'My father is a farmer, and our annual family income is eighty thousand'), 'yes')
    const before = s.fields
    s = say(s, 'Actually, change our annual income to ninety thousand.')
    expect(s.fields.annualIncome).toMatchObject({ value: '90000', status: 'provisional', previous: '80000' })
    expect(lastVaani(s)).toContain('₹90,000')
    expect(lastVaani(s)).toContain('₹80,000')
    for (const id of ['fullName', 'dateOfBirth', 'institution', 'course', 'yearOfStudy', 'guardianOccupation']) {
      expect(s.fields[id]).toEqual(before[id])
    }
    s = say(s, 'yes')
    expect(s.fields.annualIncome.status).toBe('confirmed')
    expect(lastVaani(s)).toMatch(/district/) // resumes the interview where it was
  })

  it('handles a correction offered instead of "yes"', () => {
    let s = started()
    s = say(say(s, 'My name is Ananya Rao'), 'yes')
    s = say(say(s, '14 August 2006'), 'yes')
    s = say(say(s, 'Government First Grade College, Dharwad'), 'yes')
    s = say(say(s, 'B.Com, second year'), 'yes')
    s = say(s, 'My father is a farmer, income eighty thousand')
    s = say(s, 'no, the income is ninety thousand')
    expect(s.fields.annualIncome.value).toBe('90000')
    expect(s.fields.guardianOccupation.value).toBe('Farmer (Father)')
    expect(s.awaiting).toMatchObject({ kind: 'confirm' })
  })

  it('never silently overwrites a confirmed field', () => {
    let s = started()
    s = say(say(s, 'My name is Ananya Rao'), 'yes')
    s = say(say(s, '14 August 2006'), 'yes')
    s = say(say(s, 'Government First Grade College, Dharwad'), 'yes')
    s = say(say(s, 'B.Com, second year'), 'yes')
    s = say(say(s, 'My father is a farmer, income eighty thousand'), 'yes')
    // Answering the district question while mentioning a different income, without a correction cue.
    s = say(s, 'income ninety thousand')
    expect(s.fields.annualIncome).toMatchObject({ value: '80000', status: 'confirmed' })
    expect(s.awaiting).toMatchObject({ kind: 'clarify', reason: 'overwrite_confirmed', candidate: '90000' })
    s = say(s, 'no')
    expect(s.fields.annualIncome).toMatchObject({ value: '80000', status: 'confirmed' })
  })

  it('clarifies an ambiguous amount and accepts the candidate on yes', () => {
    let s = started()
    s = { ...s, questionId: 'q-family' }
    s = say(s, 'father is a farmer and income is eighty')
    expect(s.awaiting).toMatchObject({ kind: 'clarify', reason: 'small_amount', candidate: '80000' })
    expect(s.fields.annualIncome.status).toBe('needs_clarification')
    s = say(s, 'yes')
    expect(s.fields.annualIncome).toMatchObject({ value: '80000', status: 'confirmed' })
  })

  it('re-asks when nothing was understood, and suggests typing after repeated failures', () => {
    let s = started()
    s = { ...s, questionId: 'q-dob' }
    s = say(s, 'hmm')
    expect(lastVaani(s)).toMatch(/didn't catch/)
    s = say(s, 'umm')
    expect(lastVaani(s)).toMatch(/type/)
  })

  it('repeats the question on request', () => {
    let s = started()
    s = say(s, 'repeat')
    expect(lastVaani(s)).toMatch(/full name/)
    expect(s.fields.fullName.value).toBeNull()
  })

  it('refuses to skip required fields but skips optional ones', () => {
    let s = started()
    s = say(s, 'skip')
    expect(lastVaani(s)).toMatch(/required/)
    s = { ...s, questionId: 'q-email' }
    s = say(s, 'skip')
    expect(s.skipped).toContain('email')
  })

  it('rejects invalid values with an explanation', () => {
    let s = started()
    s = { ...s, questionId: 'q-dob' }
    s = say(s, '14 August 2022')
    expect(s.fields.dateOfBirth.status).toBe('needs_clarification')
    expect(lastVaani(s)).toMatch(/15 and 40/)
  })

  it('works in Hindi with code-mixed answers', () => {
    let s = started('hi')
    s = { ...s, questionId: 'q-family' }
    s = say(s, 'Mere papa farmer hain, annual income assi hazaar')
    expect(s.fields.annualIncome.value).toBe('80000')
    expect(s.fields.guardianOccupation.value).toBe('Farmer (Father)')
    expect(lastVaani(s)).toMatch(/क्या यह सही है/)
    s = say(s, 'हां')
    expect(s.fields.annualIncome.status).toBe('confirmed')
  })

  it('works in Kannada with code-mixed answers', () => {
    let s = started('kn')
    s = { ...s, questionId: 'q-family' }
    s = say(s, 'ನಮ್ಮ ತಂದೆ farmer, yearly income eighty thousand')
    expect(s.fields.annualIncome.value).toBe('80000')
    expect(lastVaani(s)).toMatch(/ಸರಿಯೇ/)
    s = say(s, 'ಹೌದು')
    expect(s.fields.annualIncome.status).toBe('confirmed')
    s = say(s, 'ಆದಾಯವನ್ನು ತೊಂಬತ್ತು ಸಾವಿರಕ್ಕೆ ಬದಲಾಯಿಸಿ')
    expect(s.fields.annualIncome).toMatchObject({ value: '90000', status: 'provisional' })
  })

  it('accepts a Hindi "kar do" correction of a confirmed value', () => {
    let s = started('hi')
    s = { ...s, questionId: 'q-family' }
    s = say(say(s, 'papa kisan hain, aay assi hazaar'), 'हां')
    s = say(s, 'मेरी आय नब्बे हज़ार कर दो')
    expect(s.fields.annualIncome).toMatchObject({ value: '90000', status: 'provisional', previous: '80000' })
  })

  it('fills the declaration date from a documented system source', () => {
    let s = started()
    s = { ...s, questionId: 'q-declaration' }
    s = say(s, 'I agree')
    expect(s.fields.declaration.value).toBe('agreed')
    expect(s.fields.declarationDate.value).toBe('2026-11-28')
    expect(s.fields.declarationDate.provenance).toMatchObject({ kind: 'system' })
  })
})

describe('review and confirmation gates', () => {
  it('completes the whole interview and reaches review', () => {
    const s = answerAll(started())
    expect(s.stage).toBe('review')
    expect(readiness(s)).toMatchObject({ ready: true, missingRequired: [], unconfirmed: [] })
  })

  it('blocks confirmation while critical fields are unconfirmed', () => {
    let s = answerAll(started())
    s = reduce(s, { type: 'EDIT_FIELD', fieldId: 'mobile', value: '9876543210', now: NOW })
    expect(s.fields.mobile).toMatchObject({ status: 'provisional', provenance: { kind: 'manual_edit' } })
    expect(readiness(s).unconfirmedCritical).toContain('mobile')
    expect(reduce(s, { type: 'PROCEED_TO_CONFIRMATION' }).stage).toBe('review')
    s = reduce(s, { type: 'CONFIRM_ALL_NONCRITICAL' })
    expect(s.fields.mobile.status).toBe('provisional') // critical fields are never bulk-confirmed
    s = reduce(s, { type: 'CONFIRM_FIELD', fieldId: 'mobile' })
    s = reduce(s, { type: 'PROCEED_TO_CONFIRMATION' })
    expect(s.stage).toBe('confirmation')
  })

  it('requires final consent before export', () => {
    let s = answerAll(started())
    s = reduce(s, { type: 'PROCEED_TO_CONFIRMATION' })
    expect(reduce(s, { type: 'EXPORTED', now: NOW }).stage).toBe('confirmation')
    s = reduce(s, { type: 'SET_FINAL_CONSENT', value: true })
    s = reduce(s, { type: 'EXPORTED', now: NOW })
    expect(s.stage).toBe('export')
  })

  it('supports voice corrections on the review screen', () => {
    let s = answerAll(started())
    s = say(s, 'change my income to one lakh')
    expect(s.stage).toBe('review')
    expect(s.fields.annualIncome).toMatchObject({ value: '100000', status: 'provisional' })
    expect(readiness(s).ready).toBe(false)
    s = say(s, 'yes')
    expect(s.fields.annualIncome.status).toBe('confirmed')
    expect(readiness(s).ready).toBe(true)
  })
})
