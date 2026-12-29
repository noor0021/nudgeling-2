/** Every sound is made here, in the browser. There are no sound files. */

let ctx: AudioContext | null = null

export function audio(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  return ctx
}

/** Setting up sound takes a slow phone a fifth of a second, so it happens while nothing moves. */
export function warmUp() {
  if ('requestIdleCallback' in window) requestIdleCallback(() => audio(), { timeout: 4000 })
  else setTimeout(audio, 1200)
}

/** Browsers keep a page silent until it is touched. True when it may already make a sound. */
export async function mayPlay(): Promise<boolean> {
  const c = audio()
  if (c.state === 'running') return true
  // Some browsers never answer when they refuse, so waiting has an end.
  await Promise.race([c.resume().catch(() => {}), new Promise((done) => setTimeout(done, 150))])
  return (c.state as string) === 'running'
}

/** To be called inside a click or a key press: from then on, sound works. */
export function unlock() {
  const c = audio()
  if (c.state !== 'running') void c.resume().catch(() => {})
}

const hiss = new WeakMap<BaseAudioContext, AudioBuffer>()
export function noise(c: BaseAudioContext): AudioBuffer {
  let b = hiss.get(c)
  if (!b) {
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    hiss.set(c, b)
  }
  return b
}

/**
 * One woof of a small dog, about a fifth of a second. The voice jumps up and falls (the "woo"),
 * goes through a mouth that opens and closes, and ends in a puff of air (the "f").
 */
export function woof(c: BaseAudioContext, to: AudioNode, t: number, pitch = 1) {
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(1, t + 0.012)
  out.gain.setValueAtTime(1, t + 0.075)
  out.gain.exponentialRampToValueAtTime(0.0001, t + 0.23)
  out.connect(to)

  const rough = c.createWaveShaper()
  rough.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3.2))
  const mouth = c.createBiquadFilter()
  mouth.type = 'bandpass'
  mouth.Q.value = 1.5
  mouth.frequency.setValueAtTime(520 * pitch, t)
  mouth.frequency.exponentialRampToValueAtTime(1250 * pitch, t + 0.045)
  mouth.frequency.exponentialRampToValueAtTime(480 * pitch, t + 0.2)
  const throat = c.createBiquadFilter()
  throat.type = 'peaking'
  throat.frequency.value = 2300 * pitch
  throat.Q.value = 1.4
  throat.gain.value = 7
  const body = c.createBiquadFilter()
  body.type = 'lowpass'
  body.frequency.value = 900
  const bodyLevel = c.createGain()
  bodyLevel.gain.value = 0.55

  rough.connect(mouth).connect(throat).connect(out)
  rough.connect(body).connect(bodyLevel).connect(out)

  for (const [shape, times, level] of [
    ['sawtooth', 1, 0.8],
    ['square', 0.5, 0.35],
  ] as const) {
    const voice = c.createOscillator()
    voice.type = shape
    const f = voice.frequency
    f.setValueAtTime(250 * pitch * times, t)
    f.exponentialRampToValueAtTime(560 * pitch * times, t + 0.038)
    f.exponentialRampToValueAtTime(210 * pitch * times, t + 0.2)
    // A little growl: the voice trembles.
    const growl = c.createOscillator()
    growl.frequency.value = 78
    const depth = c.createGain()
    depth.gain.value = 46 * pitch * times
    growl.connect(depth).connect(f)
    const g = c.createGain()
    g.gain.value = level
    voice.connect(g).connect(rough)
    for (const o of [voice, growl]) {
      o.start(t)
      o.stop(t + 0.25)
    }
  }

  const air = c.createBufferSource()
  air.buffer = noise(c)
  const lips = c.createBiquadFilter()
  lips.type = 'bandpass'
  lips.frequency.value = 1900
  lips.Q.value = 0.7
  const puff = c.createGain()
  puff.gain.setValueAtTime(0.0001, t)
  puff.gain.exponentialRampToValueAtTime(0.5, t + 0.01)
  puff.gain.exponentialRampToValueAtTime(0.1, t + 0.08)
  puff.gain.exponentialRampToValueAtTime(0.26, t + 0.13)
  puff.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
  air.connect(lips).connect(puff).connect(to)
  air.start(t, Math.random())
  air.stop(t + 0.26)
}

/** A soft ceiling: whatever goes in, nothing louder than a speaker can play comes out. */
export function ceiling(c: BaseAudioContext, most = 0.86): WaveShaperNode {
  const s = c.createWaveShaper()
  s.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i - 512) / 512) * (most / Math.tanh(1)))
  s.oversample = '2x'
  return s
}

let barkOut: { c: AudioContext; node: AudioNode } | null = null
export async function bark(n = 0) {
  if (!(await mayPlay())) return
  const c = audio()
  if (barkOut?.c !== c) {
    const level = c.createGain()
    level.gain.value = 1.5
    const guard = c.createDynamicsCompressor()
    guard.threshold.value = -9
    guard.ratio.value = 8
    guard.attack.value = 0.002
    guard.release.value = 0.08
    const after = c.createGain()
    after.gain.value = 0.7
    level.connect(guard).connect(after).connect(ceiling(c)).connect(c.destination)
    barkOut = { c, node: level }
  }
  woof(c, barkOut.node, c.currentTime + 0.004, n % 2 ? 0.94 : 1.04)
}

function bell(c: BaseAudioContext, to: AudioNode, t: number, hz: number, level: number, length: number) {
  for (const [times, part] of [
    [1, 1],
    [2.01, 0.28],
    [3.02, 0.1],
  ]) {
    const o = c.createOscillator()
    o.frequency.value = hz * times
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level * part, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length / times ** 0.5)
    o.connect(g).connect(to)
    o.start(t)
    o.stop(t + length + 0.05)
  }
}

/** Time is up: three soft notes that go up. */
export async function chime() {
  if (!(await mayPlay())) return
  const c = audio()
  const t = c.currentTime + 0.02
  for (const [i, hz] of [523.25, 659.25, 783.99].entries()) bell(c, c.destination, t + i * 0.17, hz, 0.32, 1.7)
}

/** A bone for the collection: two quick bright notes. */
export async function pling() {
  if (!(await mayPlay())) return
  const c = audio()
  const t = c.currentTime + 0.01
  bell(c, c.destination, t, 783.99, 0.22, 0.5)
  bell(c, c.destination, t + 0.085, 1174.66, 0.22, 0.8)
}
