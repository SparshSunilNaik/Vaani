/** Supported conversation languages. */
export type Lang = 'en' | 'hi' | 'kn'

export const LANGS: Lang[] = ['en', 'kn', 'hi']

/** BCP-47 tags used for speech recognition / synthesis. */
export const SPEECH_TAG: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
}

export type Localized = Record<Lang, string>

export type FieldType =
  | 'text'
  | 'name'
  | 'date'
  | 'money'
  | 'phone'
  | 'email'
  | 'year'
  | 'occupation'
  | 'district'
  | 'consent'
  | 'number'
  | 'choice'

export type FieldStatus = 'unanswered' | 'provisional' | 'confirmed' | 'needs_clarification'

/** Where a value came from. Every value must have one. */
export type Provenance =
  | { kind: 'speech'; utterance: string; at: number }
  | { kind: 'typed'; utterance: string; at: number }
  | { kind: 'manual_edit'; at: number }
  | { kind: 'system'; note: string; at: number }

export interface Validation {
  minLength?: number
  maxLength?: number
  min?: number
  max?: number
  /** For dates: allowed age range in years at the time of the declaration. */
  minAge?: number
  maxAge?: number
  pattern?: string
  patternMessage?: Localized
}

export interface ChoiceOption {
  value: string
  label: Localized
  /** Lower-case cue words in any script that select this option. */
  cues: string[]
}

export interface FieldDef {
  id: string
  label: Localized
  type: FieldType
  required: boolean
  /** Critical fields must be confirmed individually before export. */
  critical?: boolean
  validation?: Validation
  options?: ChoiceOption[]
  /** Cue words (any script) that identify this field in a correction like "change my X to ...". */
  cues: string[]
  /** Short spoken example used in clarification prompts. */
  hint: Localized
  /** If set, the field is filled by the system (e.g. today's date) with documented provenance. */
  systemDefault?: 'today'
}

export interface QuestionDef {
  id: string
  fields: string[]
  prompt: Localized
}

export interface FormDef {
  id: string
  version: string
  title: Localized
  subtitle: Localized
  /** Disclaimer printed on the form and the PDF. */
  disclaimer: string
  fields: FieldDef[]
  questions: QuestionDef[]
  /** Text of the declaration the applicant agrees to. */
  declarationText?: Localized
}

export interface FieldState {
  id: string
  value: string | null
  status: FieldStatus
  provenance: Provenance | null
  errors: string[]
  /** Candidate awaiting user confirmation when status is needs_clarification. */
  candidate?: string | null
  /** Previous value, kept when a correction replaces it (shown in review). */
  previous?: string | null
}
