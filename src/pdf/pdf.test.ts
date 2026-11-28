import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PDFDocument } from 'pdf-lib'
import { buildPdf, identifyTemplate } from './buildPdf'
import { FORMS, scholarshipForm } from '../domain/forms'
import { initFields } from '../domain/session'

const fonts = {
  regular: new Uint8Array(readFileSync(resolve(__dirname, '../../public/fonts/NotoSans-Regular.ttf'))),
  bold: new Uint8Array(readFileSync(resolve(__dirname, '../../public/fonts/NotoSans-Bold.ttf'))),
}

function filled() {
  const f = initFields(scholarshipForm)
  const set = (id: string, value: string) => (f[id] = { ...f[id], value, status: 'confirmed', provenance: { kind: 'typed', utterance: value, at: 0 } })
  set('fullName', 'Ananya Rao')
  set('dateOfBirth', '2006-08-14')
  set('institution', 'Government First Grade College, Dharwad')
  set('course', 'B.Com')
  set('yearOfStudy', '2')
  set('guardianOccupation', 'Farmer (Father)')
  set('annualIncome', '90000')
  set('district', 'Dharwad')
  set('mobile', '9845012345')
  set('declaration', 'agreed')
  set('declarationDate', '2026-11-28')
  return f
}

/** Extract text the way an ordinary PDF viewer would (PDF.js). */
async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise
  let out = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    out += content.items.map((it) => ('str' in it ? it.str : '')).join('\n') + '\n'
  }
  return out
}

describe('PDF export', () => {
  it('produces a valid, populated, identifiable PDF', async () => {
    const bytes = await buildPdf(scholarshipForm, filled(), { fonts, generatedAt: new Date(2026, 10, 28) })
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe('%PDF-')
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(1)
    expect(doc.getKeywords()).toContain('vaani-template:vidya-scholarship:v1')
    const text = await pdfText(bytes)
    for (const v of ['Ananya Rao', '14 August 2006', 'B.Com', '2nd year', 'Farmer (Father)', '₹90,000', 'Dharwad', '98450 12345', 'SAMPLE FORM']) {
      expect(text).toContain(v)
    }
    expect(text).toContain('Agreed by the applicant through Vaani on 28 November 2026.')
    expect(text).toContain('Vaani does not create signatures')
    expect((await identifyTemplate(bytes, FORMS))?.id).toBe(scholarshipForm.id)
  })

  it('marks missing required fields instead of inventing values', async () => {
    const f = filled()
    f.mobile = { ...f.mobile, value: null, status: 'unanswered' }
    const text = await pdfText(await buildPdf(scholarshipForm, f, { fonts, generatedAt: new Date(2026, 10, 28) }))
    expect(text).toContain('Not provided (required)')
  })

  it('builds a blank template that Vaani recognises on upload', async () => {
    const bytes = await buildPdf(scholarshipForm, initFields(scholarshipForm), { fonts, generatedAt: new Date(), blank: true })
    expect((await identifyTemplate(bytes, FORMS))?.id).toBe(scholarshipForm.id)
    expect(await identifyTemplate(new Uint8Array([1, 2, 3]), FORMS)).toBeNull()
  })
})
