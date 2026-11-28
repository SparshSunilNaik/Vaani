/**
 * Builds the completed (or blank) sample form as a real PDF with pdf-lib.
 *
 * - Latin text uses embedded Noto Sans (includes ₹).
 * - Indic-script values (e.g. a name spoken in Kannada) are shaped by the
 *   browser via an injected `renderIndic` (canvas → PNG) because pdf-lib does
 *   not perform complex-script shaping. Without a renderer they are marked.
 * - Missing values are printed as "Not provided".
 * - Nothing is signed: the signature box is left for a handwritten signature.
 */
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import type { FieldState, FormDef } from '../domain/types'
import { formatValue, formatDate } from '../domain/format'
import { hasIndicScript } from '../nlu/normalize'

export interface IndicImage {
  png: Uint8Array
  width: number
  height: number
}

export interface PdfOptions {
  fonts: { regular: Uint8Array; bold: Uint8Array }
  /** Render complex-script text to a PNG at the given CSS pixel font size. */
  renderIndic?: (text: string, fontPx: number, color: string) => Promise<IndicImage>
  generatedAt: Date
  blank?: boolean
}

export const TEMPLATE_KEYWORD = (form: FormDef) => `vaani-template:${form.id}:v${form.version}`

const INK = rgb(0.106, 0.141, 0.125)
const MUTED = rgb(0.37, 0.42, 0.39)
const LINE = rgb(0.84, 0.81, 0.75)
const JADE = rgb(0.122, 0.361, 0.29)
const AMBER_BG = rgb(0.984, 0.945, 0.863)
const AMBER = rgb(0.55, 0.36, 0.05)
const RED = rgb(0.62, 0.22, 0.14)

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (font.widthOfTextAtSize(next, size) > width && cur) {
      lines.push(cur)
      cur = w
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

export async function buildPdf(form: FormDef, fields: Record<string, FieldState>, opts: PdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const regular = await doc.embedFont(opts.fonts.regular, { subset: true })
  const bold = await doc.embedFont(opts.fonts.bold, { subset: true })
  doc.setTitle(`${form.title.en}${opts.blank ? ' (blank sample)' : ' — completed sample'}`)
  doc.setSubject(form.disclaimer)
  doc.setKeywords([TEMPLATE_KEYWORD(form), 'vaani', 'sample'])
  doc.setProducer('Vaani prototype (pdf-lib)')
  doc.setCreator('Vaani')
  doc.setCreationDate(opts.generatedAt)

  const page: PDFPage = doc.addPage([595.28, 841.89]) // A4
  const { width, height } = page.getSize()
  const M = 48
  let y = height - M

  // Header
  page.drawText('VAANI', { x: M, y: y - 10, size: 10, font: bold, color: JADE })
  page.drawText('SAMPLE FORM · FOR DEMONSTRATION ONLY', {
    x: width - M - regular.widthOfTextAtSize('SAMPLE FORM · FOR DEMONSTRATION ONLY', 8),
    y: y - 9,
    size: 8,
    font: regular,
    color: AMBER,
  })
  y -= 22
  page.drawLine({ start: { x: M, y }, end: { x: width - M, y }, thickness: 1.2, color: JADE })
  y -= 30
  page.drawText(form.title.en, { x: M, y, size: 19, font: bold, color: INK })
  y -= 18
  page.drawText(opts.blank ? 'Application form (blank)' : 'Application form', { x: M, y, size: 10, font: regular, color: MUTED })
  y -= 22

  // Disclaimer band
  const disc = wrap(form.disclaimer, regular, 8.5, width - 2 * M - 20)
  const discH = disc.length * 11 + 12
  page.drawRectangle({ x: M, y: y - discH, width: width - 2 * M, height: discH, color: AMBER_BG })
  disc.forEach((l, i) => page.drawText(l, { x: M + 10, y: y - 15 - i * 11, size: 8.5, font: regular, color: AMBER }))
  y -= discH + 22

  // Fields
  const rowFields = form.fields.filter((f) => f.type !== 'consent' && !f.systemDefault)
  const colW = (width - 2 * M - 16) / 2
  const rowH = 46
  let idx = 0
  for (const def of rowFields) {
    const col = idx % 2
    const x = M + col * (colW + 16)
    if (col === 0 && idx > 0) y -= rowH
    const st = fields[def.id]
    page.drawText(`${idx + 1}. ${def.label.en.toUpperCase()}`, { x, y, size: 7.5, font: bold, color: MUTED })
    page.drawLine({ start: { x, y: y - 26 }, end: { x: x + colW, y: y - 26 }, thickness: 0.8, color: LINE })
    const raw = st?.value ?? null
    if (opts.blank) {
      // leave empty
    } else if (raw === null || raw === '') {
      page.drawText(def.required ? 'Not provided (required)' : 'Not provided', { x, y: y - 20, size: 10, font: regular, color: def.required ? RED : MUTED })
    } else {
      const text = formatValue(def, raw, 'en')
      if (hasIndicScript(text)) {
        if (opts.renderIndic) {
          const img = await opts.renderIndic(text, 28, '#1b2420')
          const png = await doc.embedPng(img.png)
          const h = 15
          const w = Math.min(colW, (img.width / img.height) * h)
          page.drawImage(png, { x, y: y - 23, width: w, height: (w / ((img.width / img.height) * h)) * h })
        } else {
          page.drawText('[Indic-script value — open in browser to render]', { x, y: y - 20, size: 9, font: regular, color: MUTED })
        }
      } else {
        const size = regular.widthOfTextAtSize(text, 12) > colW ? 9.5 : 12
        const lines = wrap(text, regular, size, colW)
        page.drawText(lines[0] + (lines.length > 1 ? '…' : ''), { x, y: y - 20, size, font: regular, color: INK })
      }
    }
    idx++
  }
  y -= rowH + 10

  // Declaration
  page.drawLine({ start: { x: M, y }, end: { x: width - M, y }, thickness: 0.8, color: LINE })
  y -= 20
  page.drawText('DECLARATION', { x: M, y, size: 8, font: bold, color: MUTED })
  y -= 16
  const declText = form.declarationText?.en ?? ''
  for (const l of wrap(`“${declText}”`, regular, 10.5, width - 2 * M)) {
    page.drawText(l, { x: M, y, size: 10.5, font: regular, color: INK })
    y -= 14
  }
  y -= 6
  const consent = Object.values(fields).find((f) => form.fields.find((d) => d.id === f.id)?.type === 'consent')
  const dateDef = form.fields.find((d) => d.systemDefault === 'today')
  const dateVal = dateDef ? fields[dateDef.id]?.value : null
  if (!opts.blank) {
    if (consent?.value === 'agreed') {
      // vector check mark (no glyph dependency)
      page.drawRectangle({ x: M, y: y - 3, width: 11, height: 11, borderColor: JADE, borderWidth: 1 })
      page.drawLine({ start: { x: M + 2, y: y + 2 }, end: { x: M + 4.5, y: y - 0.8 }, thickness: 1.4, color: JADE })
      page.drawLine({ start: { x: M + 4.5, y: y - 0.8 }, end: { x: M + 9.5, y: y + 6 }, thickness: 1.4, color: JADE })
      page.drawText(`Agreed by the applicant through Vaani${dateVal ? ` on ${formatDate(dateVal, 'en')}` : ''}.`, { x: M + 18, y, size: 10, font: bold, color: JADE })
    } else {
      page.drawText('Declaration not accepted.', { x: M, y, size: 10, font: bold, color: RED })
    }
  } else {
    page.drawRectangle({ x: M, y: y - 3, width: 11, height: 11, borderColor: INK, borderWidth: 1 })
    page.drawText('I agree', { x: M + 18, y, size: 10, font: regular, color: INK })
  }
  y -= 44

  // Date + signature (never fabricated)
  page.drawText('DATE', { x: M, y, size: 7.5, font: bold, color: MUTED })
  page.drawText('SIGNATURE OF APPLICANT', { x: M + colW + 16, y, size: 7.5, font: bold, color: MUTED })
  page.drawLine({ start: { x: M, y: y - 26 }, end: { x: M + colW, y: y - 26 }, thickness: 0.8, color: LINE })
  page.drawRectangle({ x: M + colW + 16, y: y - 48, width: colW, height: 40, borderColor: LINE, borderWidth: 0.8 })
  if (!opts.blank && dateVal) page.drawText(formatDate(dateVal, 'en'), { x: M, y: y - 20, size: 12, font: regular, color: INK })
  page.drawText('To be signed by hand. Vaani does not create signatures.', { x: M + colW + 16, y: y - 60, size: 7.5, font: regular, color: MUTED })
  y -= 90

  // Footer
  const foot = opts.blank
    ? 'Blank Vaani sample template. Upload this file in Vaani to fill it by voice.'
    : `Generated by the Vaani prototype on ${formatDate(
        `${opts.generatedAt.getFullYear()}-${String(opts.generatedAt.getMonth() + 1).padStart(2, '0')}-${String(opts.generatedAt.getDate()).padStart(2, '0')}`,
        'en',
      )}. All values were confirmed by the applicant. Not submitted to any authority.`
  page.drawLine({ start: { x: M, y: 64 }, end: { x: width - M, y: 64 }, thickness: 0.6, color: LINE })
  wrap(foot, regular, 7.5, width - 2 * M).forEach((l, i) => page.drawText(l, { x: M, y: 50 - i * 10, size: 7.5, font: regular, color: MUTED }))
  page.drawText(TEMPLATE_KEYWORD(form), { x: width - M - regular.widthOfTextAtSize(TEMPLATE_KEYWORD(form), 6), y: 30, size: 6, font: regular, color: LINE })

  return doc.save()
}

/** Identify an uploaded PDF as one of Vaani's supported templates (by embedded identifier). */
export async function identifyTemplate(bytes: ArrayBuffer | Uint8Array, forms: FormDef[]): Promise<FormDef | null> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    const kw = doc.getKeywords() ?? ''
    return forms.find((f) => kw.includes(TEMPLATE_KEYWORD(f))) ?? null
  } catch {
    return null
  }
}
