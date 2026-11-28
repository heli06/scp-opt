/** 救援段的声音：不依赖素材文件，浏览器里直接合成，素材库接好后可整体替换 */
let ctx: AudioContext | null = null
let hum: { osc: OscillatorNode[]; gain: GainNode } | null = null

function ac(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    if (!ctx) ctx = new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function noise(dur: number, gain: number, freq: number, type: BiquadFilterType = 'lowpass') {
  const c = ac()
  if (!c) return
  const len = Math.max(1, Math.floor(c.sampleRate * dur))
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(gain, c.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start()
  src.stop(c.currentTime + dur)
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, end?: number) {
  const c = ac()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, c.currentTime)
  if (end) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), c.currentTime + dur)
  g.gain.setValueAtTime(gain, c.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur)
  o.connect(g).connect(c.destination)
  o.start()
  o.stop(c.currentTime + dur)
}

export function breach() {
  tone(62, 0.5, 'sine', 0.24, 30)
  noise(0.2, 0.2, 900)
}

export function humStart() {
  const c = ac()
  if (!c || hum) return
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, c.currentTime)
  g.gain.linearRampToValueAtTime(0.1, c.currentTime + 0.8)
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 220
  const osc = [54, 57.5].map((hz) => {
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = hz
    o.connect(f)
    o.start()
    return o
  })
  f.connect(g).connect(c.destination)
  hum = { osc, gain: g }
}

export function humStop() {
  if (!hum) return
  const c = ctx
  const h = hum
  hum = null
  if (!c) return
  h.gain.gain.cancelScheduledValues(c.currentTime)
  h.gain.gain.setValueAtTime(h.gain.gain.value, c.currentTime)
  h.gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5)
  h.osc.forEach((o) => o.stop(c.currentTime + 0.55))
}

export function arc() {
  tone(1400, 0.12, 'square', 0.09, 180)
  noise(0.08, 0.12, 3200, 'bandpass')
}

export function radio() {
  noise(0.07, 0.09, 1800, 'bandpass')
  tone(520, 0.04, 'square', 0.035)
}
