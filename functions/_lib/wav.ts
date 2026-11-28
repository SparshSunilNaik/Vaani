import { HttpError } from './http'

export const MAX_AUDIO_BYTES = 1_100_000 // ~34 s of 16 kHz mono 16-bit PCM
export const MAX_AUDIO_MS = 30_000
export const MIN_AUDIO_MS = 300

export interface WavInfo {
  sampleRate: number
  channels: number
  bitsPerSample: number
  durationMs: number
}

/**
 * Validates that the body is a PCM WAV we produced (16 kHz mono 16-bit) and
 * computes its true duration from the data chunk — the client's claims are
 * never trusted for size or cost accounting.
 */
export function inspectWav(bytes: Uint8Array): WavInfo {
  if (bytes.length > MAX_AUDIO_BYTES) throw new HttpError('payload_too_large')
  if (bytes.length < 44) throw new HttpError('unsupported_media')
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3])
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new HttpError('unsupported_media')
  let off = 12
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null
  let dataLen = -1
  while (off + 8 <= bytes.length) {
    const id = tag(off)
    const size = v.getUint32(off + 4, true)
    if (id === 'fmt ') {
      fmt = { format: v.getUint16(off + 8, true), channels: v.getUint16(off + 10, true), rate: v.getUint32(off + 12, true), bits: v.getUint16(off + 22, true) }
    } else if (id === 'data') {
      dataLen = Math.min(size, bytes.length - off - 8)
      break
    }
    off += 8 + size + (size % 2)
  }
  if (!fmt || dataLen < 0) throw new HttpError('unsupported_media')
  if (fmt.format !== 1 || fmt.channels !== 1 || fmt.bits !== 16 || fmt.rate !== 16000) throw new HttpError('unsupported_media', { expected: 'PCM 16 kHz mono 16-bit' })
  const durationMs = (dataLen / (fmt.rate * fmt.channels * (fmt.bits / 8))) * 1000
  if (durationMs > MAX_AUDIO_MS) throw new HttpError('audio_too_long', { maxMs: MAX_AUDIO_MS })
  if (durationMs < MIN_AUDIO_MS) throw new HttpError('audio_too_short')
  return { sampleRate: fmt.rate, channels: fmt.channels, bitsPerSample: fmt.bits, durationMs }
}
