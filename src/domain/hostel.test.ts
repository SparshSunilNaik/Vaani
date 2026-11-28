import { describe, expect, it } from 'vitest'
import { newSession, reduce, readiness, type Event, type Session } from './session'
import { hostelForm } from './forms'

const NOW = Date.UTC(2026, 10, 28, 10)
const say = (s: Session, text: string) => reduce(s, { type: 'UTTERANCE', text, source: 'typed', now: NOW })
const lastVaani = (s: Session) => [...s.transcript].reverse().find((t) => t.role === 'vaani')!.text

describe('secondary form (hostel request) runs on the same engine', () => {
  it('completes with different fields, multi-field answers and a choice field', () => {
    let s = ([
      { type: 'START' },
      { type: 'CHOOSE_LANGUAGE', lang: 'en' },
      { type: 'CHOOSE_FORM', formId: hostelForm.id },
      { type: 'BEGIN_INTERVIEW', now: NOW },
    ] as Event[]).reduce(reduce, newSession())
    expect(Object.keys(s.fields)).toEqual(hostelForm.fields.map((f) => f.id))
    s = say(say(s, 'Ananya Rao'), 'yes')
    s = say(say(s, 'KLE Technological University'), 'yes')
    s = say(s, 'My home is in Belgaum district, about 120 kilometres away')
    expect(s.fields.homeDistrict.value).toBe('Belagavi')
    expect(s.fields.distanceKm.value).toBe('120')
    s = say(s, 'yes')
    s = say(s, 'nine eight four five zero one two three four five')
    expect(s.fields.guardianMobile.value).toBe('9845012345')
    s = say(s, 'yes')
    expect(lastVaani(s)).toMatch(/vegetarian/)
    s = say(s, 'pure veg please')
    expect(s.fields.messPreference.value).toBe('veg')
    s = say(s, 'yes')
    s = say(say(s, 'I agree'), 'yes')
    expect(s.stage).toBe('review')
    expect(readiness(s).ready).toBe(true)
  })

  it('understands a Hindi mess preference', () => {
    let s = ([
      { type: 'START' },
      { type: 'CHOOSE_LANGUAGE', lang: 'hi' },
      { type: 'CHOOSE_FORM', formId: hostelForm.id },
      { type: 'BEGIN_INTERVIEW', now: NOW },
    ] as Event[]).reduce(reduce, newSession())
    s = { ...s, questionId: 'q-mess' }
    s = say(s, 'मुझे शाकाहारी खाना चाहिए')
    expect(s.fields.messPreference.value).toBe('veg')
  })
})
