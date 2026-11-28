import { describe, expect, it } from 'vitest'
import { encodeWav, EndPointer, normalize, resample, rms } from './audio'

describe('WAV encoding', () => {
  it('writes a valid 16 kHz mono 16-bit PCM header', () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]))
    const v = new DataView(wav.buffer)
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe('WAVE')
    expect(v.getUint16(20, true)).toBe(1)
    expect(v.getUint16(22, true)).toBe(1)
    expect(v.getUint32(24, true)).toBe(16000)
    expect(v.getUint16(34, true)).toBe(16)
    expect(v.getUint32(40, true)).toBe(10)
    expect(v.getInt16(44 + 6, true)).toBe(32767)
    expect(v.getInt16(44 + 8, true)).toBe(-32768)
  })
  it('peak-normalises quiet recordings with a gain cap', () => {
    expect(Math.max(...normalize(new Float32Array([0.1, -0.2])))).toBeCloseTo(0.45)
    expect(Math.min(...normalize(new Float32Array([0.1, -0.2])))).toBeCloseTo(-0.9)
    expect(normalize(new Float32Array([0.001]))[0]).toBeCloseTo(0.02) // capped at 20×
  })
  it('resamples 48 kHz to 16 kHz', () => {
    expect(resample(new Float32Array(48000), 48000).length).toBe(16000)
  })
})

describe('end-pointer', () => {
  const frame = 20
  it('ends after silence following speech, not during a short pause', () => {
    const ep = new EndPointer()
    expect(rms(new Float32Array([0.1, -0.1]))).toBeCloseTo(0.1)
    for (let i = 0; i < 20; i++) ep.push(0.002, frame) // background
    expect(ep.push(0.2, frame)).toBe('none') // one loud window is not enough (could be a click)
    expect(ep.push(0.2, frame)).toBe('speech_start')
    for (let i = 0; i < 25; i++) expect(ep.push(0.2, frame)).toBe('none')
    for (let i = 0; i < 50; i++) expect(ep.push(0.002, frame)).toBe('none') // 1 s pause ("my name is …")
    expect(ep.push(0.2, frame)).toBe('none') // speech resumes
    let ev = 'none'
    for (let i = 0; i < 100 && ev === 'none'; i++) ev = ep.push(0.002, frame)
    expect(ev).toBe('end')
  })
  it('learns a noisy room (ambient above the default threshold) and still ends promptly', () => {
    const ep = new EndPointer()
    const noise = 0.03 // e.g. a ceiling fan + traffic, above minLevel
    for (let i = 0; i < 50; i++) expect(ep.push(noise, frame)).toBe('none') // 1 s of room noise: not speech
    ep.push(0.25, frame)
    expect(ep.push(0.25, frame)).toBe('speech_start')
    for (let i = 0; i < 60; i++) ep.push(0.25, frame) // 1.2 s of speech
    let ms = 0
    let ev = 'none'
    while (ev === 'none' && ms < 10000) {
      ev = ep.push(noise, frame)
      ms += frame
    }
    expect(ev).toBe('end')
    expect(ms).toBeLessThanOrEqual(1700) // ends ≈ 1.6 s after speech, not seconds later
  })
  it('ignores isolated noise spikes after speech (they must not reset the silence timer)', () => {
    const ep = new EndPointer()
    for (let i = 0; i < 20; i++) ep.push(0.002, frame)
    for (let i = 0; i < 30; i++) ep.push(0.2, frame)
    let ms = 0
    let ev = 'none'
    for (let i = 0; ev === 'none' && i < 500; i++) {
      ev = ep.push(i % 7 === 0 ? 0.05 : 0.004, frame) // a spike every 140 ms (keyboard, fan rattle)
      ms += frame
    }
    expect(ev).toBe('end')
    expect(ms).toBeLessThanOrEqual(1700)
  })
  it('ends promptly when room noise after speech stays just under the absolute threshold', () => {
    const ep = new EndPointer()
    for (let i = 0; i < 20; i++) ep.push(0.003, frame)
    for (let i = 0; i < 60; i++) ep.push(i % 10 < 8 ? 0.08 : 0.03, frame) // speech ≈ 0.07
    let ms = 0
    let ev = 'none'
    for (let i = 0; ev === 'none' && i < 500; i++) {
      ev = ep.push(0.0145 + (i % 3) * 0.001, frame) // reverb / gain-boosted room noise
      ms += frame
    }
    expect(ev).toBe('end')
    expect(ms).toBeLessThanOrEqual(1700)
  })
  it('reports no speech', () => {
    const ep = new EndPointer()
    let ev = 'none'
    for (let i = 0; i < 1000 && ev === 'none'; i++) ev = ep.push(0.001, frame)
    expect(ev).toBe('no_speech')
  })
  it('caps the recording length', () => {
    const ep = new EndPointer()
    for (let i = 0; i < 20; i++) ep.push(0.003, frame) // quiet lead-in after tapping
    let ev = 'none'
    // continuous talking: syllables (loud) with short dips, never a 1.6 s silence
    for (let i = 0; i < 3000 && (ev === 'none' || ev === 'speech_start'); i++) ev = ep.push(i % 12 < 9 ? 0.3 : 0.05, frame)
    expect(ev).toBe('max')
  })
})
