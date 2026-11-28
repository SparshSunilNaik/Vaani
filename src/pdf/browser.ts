import type { FieldState, FormDef } from '../domain/types'
import type { IndicImage } from './buildPdf'
import { initFields } from '../domain/session'

let fontCache: Promise<{ regular: Uint8Array; bold: Uint8Array }> | null = null

function loadFonts() {
  fontCache ??= Promise.all(
    ['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf'].map((f) =>
      fetch(`${import.meta.env.BASE_URL}fonts/${f}`).then((r) => {
        if (!r.ok) throw new Error(`Font ${f} failed to load`)
        return r.arrayBuffer()
      }),
    ),
  ).then(([regular, bold]) => ({ regular: new Uint8Array(regular), bold: new Uint8Array(bold) }))
  return fontCache
}

/** Shape Kannada/Devanagari with the browser's text engine and return a PNG. */
async function renderIndic(text: string, fontPx: number, color: string): Promise<IndicImage> {
  const family = "'Noto Sans Kannada Variable', 'Noto Sans Devanagari Variable', sans-serif"
  try {
    await document.fonts.load(`${fontPx}px ${family}`, text)
  } catch {
    /* fall back to whatever is available */
  }
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  ctx.font = `${fontPx}px ${family}`
  const w = Math.ceil(ctx.measureText(text).width) + 8
  const h = Math.ceil(fontPx * 1.5)
  canvas.width = w
  canvas.height = h
  const c2 = canvas.getContext('2d')!
  c2.font = `${fontPx}px ${family}`
  c2.fillStyle = color
  c2.textBaseline = 'middle'
  c2.fillText(text, 2, h / 2)
  const blob: Blob = await new Promise((res) => canvas.toBlob((b) => res(b!), 'image/png'))
  return { png: new Uint8Array(await blob.arrayBuffer()), width: w, height: h }
}

export async function makePdfBlob(form: FormDef, fields: Record<string, FieldState>, blank = false): Promise<Blob> {
  const { buildPdf } = await import('./buildPdf') // pdf-lib + fontkit load on demand
  const bytes = await buildPdf(form, fields, { fonts: await loadFonts(), renderIndic, generatedAt: new Date(), blank })
  return new Blob([bytes as BlobPart], { type: 'application/pdf' })
}

export async function blankTemplateBlob(form: FormDef) {
  return makePdfBlob(form, initFields(form), true)
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function identifyUpload(bytes: Uint8Array, forms: FormDef[]) {
  const { identifyTemplate } = await import('./buildPdf')
  return identifyTemplate(bytes, forms)
}
