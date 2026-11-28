import type { FormDef } from '../types'
import { scholarshipForm } from './scholarship'
import { hostelForm } from './hostel'

export const FORMS: FormDef[] = [scholarshipForm, hostelForm]

export function getForm(id: string): FormDef {
  const f = FORMS.find((x) => x.id === id)
  if (!f) throw new Error(`Unknown form ${id}`)
  return f
}

export { scholarshipForm, hostelForm }
