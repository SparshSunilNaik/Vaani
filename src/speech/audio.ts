/**
 * Audio utilities for server-side recognition providers.
 * Pure functions (WAV encoding, voice-activity end-pointing) are unit-tested;
 * the capture class wraps getUserMedia + AudioWorklet.
 */

export const TARGET_RATE = 16000

/** Encode mono Float32 samples [-1, 1] as a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate = TARGET_RATE): Uint8Array {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, sampleRate, true)
  v.setUint32(28, sampleRate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Uint8Array(buf)
}

/** Linear resample (adequate for speech). */
export function resample(input: Float32Array, from: number, to = TARGET_RATE): Float32Array {
  if (from === to) return input
  const ratio = from / to
  const out = new Float32Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio
    const i0 = Math.floor(x)
    const i1 = Math.min(i0 + 1, input.length - 1)
    out[i] = input[i0] + (input[i1] - input[i0]) * (x - i0)
  }
  return out
}

/** Peak-normalise to ~0.9 FS (gain capped at 20×) — capture runs without auto-gain. */
export function normalize(x: Float32Array, target = 0.9, maxGain = 20): Float32Array {
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]))
  if (peak === 0) return x
  const g = Math.min(maxGain, target / peak)
  if (g <= 1) return x
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length; i++) out[i] = x[i] * g
  return out
}

export function rms(frame: Float32Array): number {
  let s = 0
  for (let i = 0; i < frame.length; i++) s += frame[i] * frame[i]
  return Math.sqrt(s / Math.max(1, frame.length))
}

export interface VadConfig {
  /** RMS above noise floor × this factor counts as speech. */
  ratio: number
  /** Absolute minimum RMS for speech. */
  minLevel: number
  /** End the turn after this much silence following speech. */
  endSilenceMs: number
  /** Give up if no speech starts within this time. */
  noSpeechMs: number
  /** Hard cap on recording length. */
  maxMs: number
}

export const DEFAULT_VAD: VadConfig = { ratio: 4, minLevel: 0.002, endSilenceMs: 1600, noSpeechMs: 8000, maxMs: 30000 }

const CALIBRATION_MS = 300

export type VadEvent = 'none' | 'speech_start' | 'end' | 'no_speech' | 'max'

/**
 * Energy-based end-pointer. Feed it frame levels with their duration; it
 * tracks an adaptive noise floor and reports when the turn should end.
 */
export class EndPointer {
  private floor = 0
  private calN = 0
  private loud = 0
  private speechLevel = 0
  private elapsed = 0
  private silence = 0
  speaking = false
  heardSpeech = false
  get debugFloor() {
    return this.floor
  }

  constructor(private cfg: VadConfig = DEFAULT_VAD) {}

  push(level: number, ms: number): VadEvent {
    this.elapsed += ms
    // Minimum-tracking noise floor: drops quickly to quiet frames, rises slowly
    // (~1 %/frame) otherwise. This learns a loud room (fans, traffic) even when
    // its noise is above the initial threshold, instead of mistaking it for speech.
    if (this.elapsed <= CALIBRATION_MS) {
      // Calibrate on the first 300 ms (before people start talking): mean level.
      this.calN++
      this.floor += (level - this.floor) / this.calN
    } else if (level < this.floor) this.floor = this.floor * 0.7 + level * 0.3
    else this.floor += (level - this.floor) * 0.001 // slow drift only (~20 s time constant)
    // After speech has started, also require a fraction of the speaker's own level,
    // so lingering room noise/reverb does not hold the turn open.
    const threshold = Math.max(this.cfg.minLevel, this.floor * this.cfg.ratio, this.speechLevel * 0.25)
    let ev: VadEvent = 'none'
    // Require two consecutive loud windows (hysteresis) so clicks and isolated
    // noise spikes neither start speech nor reset the end-of-turn silence timer.
    this.loud = this.elapsed > CALIBRATION_MS && level > threshold ? this.loud + 1 : 0
    if (this.loud >= 2) {
      this.speechLevel = this.speechLevel ? this.speechLevel * 0.9 + level * 0.1 : level
      if (!this.heardSpeech) ev = 'speech_start'
      this.heardSpeech = true
      this.speaking = true
      this.silence = 0
    } else {
      if (this.heardSpeech) this.silence += ms
      this.speaking = false
    }
    if (this.elapsed >= this.cfg.maxMs) return 'max'
    if (!this.heardSpeech && this.elapsed >= this.cfg.noSpeechMs) return 'no_speech'
    if (this.heardSpeech && this.silence >= this.cfg.endSilenceMs) return 'end'
    return ev
  }
}

const WORKLET = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (ch) this.port.postMessage(ch.slice(0))
    return true
  }
}
registerProcessor('vaani-tap', Tap)
`

export interface CaptureHandlers {
  onLevel?: (level: number) => void
  onSpeechStart?: () => void
  onEnd: (wav: Uint8Array | null, reason: 'end' | 'max' | 'stopped' | 'no_speech', durationMs: number) => void
  onError: (kind: 'permission_denied' | 'no_microphone' | 'unsupported' | 'failed', detail?: string) => void
}

/** Records one utterance from the microphone; nothing is kept after onEnd. */
export class UtteranceCapture {
  private ctx: AudioContext | null = null
  private stream: MediaStream | null = null
  private chunks: Float32Array[] = []
  private done = false
  private rate = TARGET_RATE
  private h: CaptureHandlers | null = null

  static supported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioWorkletNode !== 'undefined'
  }

  async start(h: CaptureHandlers, cfg: VadConfig = DEFAULT_VAD) {
    this.h = h
    if (!UtteranceCapture.supported()) return h.onError('unsupported')
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } })
    } catch (e) {
      const name = (e as DOMException)?.name
      return h.onError(name === 'NotAllowedError' || name === 'SecurityError' ? 'permission_denied' : name === 'NotFoundError' ? 'no_microphone' : 'failed', String(e))
    }
    if (this.done) return this.cleanup()
    try {
      this.ctx = new AudioContext()
      this.rate = this.ctx.sampleRate
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
      await this.ctx.audioWorklet.addModule(url)
      URL.revokeObjectURL(url)
      const src = this.ctx.createMediaStreamSource(this.stream)
      const node = new AudioWorkletNode(this.ctx, 'vaani-tap')
      const ep = new EndPointer(cfg)
      let debug = false
      try {
        debug = localStorage.getItem('vaani.debugVad') === '1'
      } catch {
        /* ignore */
      }
      let acc = 0
      let peak = 0
      let win: Float32Array[] = []
      let winLen = 0
      node.port.onmessage = (ev: MessageEvent<Float32Array>) => {
        if (this.done) return
        const frame = ev.data
        this.chunks.push(frame)
        // Measure energy over ~30 ms windows: 128-sample worklet frames are too short and spiky.
        win.push(frame)
        winLen += frame.length
        if (winLen < this.rate * 0.03) return
        const joined = new Float32Array(winLen)
        let o = 0
        for (const w of win) {
          joined.set(w, o)
          o += w.length
        }
        win = []
        winLen = 0
        const level = rms(joined)
        h.onLevel?.(level)
        const r = ep.push(level, (joined.length / this.rate) * 1000)
        if (debug) {
          acc += (joined.length / this.rate) * 1000
          peak = Math.max(peak, level)
          if (acc >= 250 || r !== 'none') {
            console.debug(`[vad] peak=${peak.toFixed(4)} floor=${ep.debugFloor.toFixed(4)} speaking=${ep.speaking} heard=${ep.heardSpeech} ev=${r}`)
            acc = 0
            peak = 0
          }
        }
        if (r === 'speech_start') h.onSpeechStart?.()
        if (r === 'end' || r === 'max') this.finish(h, r)
        if (r === 'no_speech') this.finish(h, 'no_speech')
      }
      src.connect(node)
    } catch (e) {
      this.cleanup()
      h.onError('failed', String(e))
    }
  }

  /** User tapped stop: deliver what was recorded so far through onEnd. */
  stop() {
    if (this.h) this.finish(this.h, 'stopped')
    else this.abort()
  }

  /** Discard everything (cancel). */
  abort() {
    this.done = true
    this.chunks = []
    this.cleanup()
  }

  private finish(h: CaptureHandlers, reason: 'end' | 'max' | 'stopped' | 'no_speech') {
    if (this.done) return
    this.done = true
    const total = this.chunks.reduce((n, c) => n + c.length, 0)
    const all = new Float32Array(total)
    let o = 0
    for (const c of this.chunks) {
      all.set(c, o)
      o += c.length
    }
    this.chunks = []
    const durationMs = (total / this.rate) * 1000
    this.cleanup()
    if (reason === 'no_speech' || total === 0) return h.onEnd(null, 'no_speech', durationMs)
    h.onEnd(encodeWav(normalize(resample(all, this.rate))), reason, durationMs)
  }

  private cleanup() {
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.ctx?.close().catch(() => {})
    this.ctx = null
  }
}
