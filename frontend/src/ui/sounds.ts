import yip from './bark.wav?url&no-inline'

/**
 * The bells and the music are made here, in the browser. The bark is a real small dog: "Bark 1"
 * by YUXUANZHAO, freesound.org/s/625274, given to everyone (CC0). Only cut, softened and levelled.
 */

let ctx: AudioContext | null = null

export function audio(): AudioContext {
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  return ctx
}

/** Setting up sound takes a slow phone a fifth of a second, so it happens while nothing moves. */
export function warmUp() {
  if ('requestIdleCallback' in window) requestIdleCallback(() => void voice(), { timeout: 4000 })
  else setTimeout(() => void voice(), 1200)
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

/** A soft ceiling: whatever goes in, nothing louder than a speaker can play comes out. */
export function ceiling(c: BaseAudioContext, most = 0.86): WaveShaperNode {
  const s = c.createWaveShaper()
  s.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i - 512) / 512) * (most / Math.tanh(1)))
  s.oversample = '2x'
  return s
}

let bark1: Promise<AudioBuffer | null> | null = null
/** The recording, fetched and unpacked once, before he needs it. */
function voice(): Promise<AudioBuffer | null> {
  const c = audio()
  bark1 ??= fetch(yip)
    .then(async (r) => c.decodeAudioData(await r.arrayBuffer()))
    .catch(() => (bark1 = null))
  return bark1
}

/** One yip. The second one of a pair is a little higher, so it never sounds like a copy. */
export async function bark(n = 0) {
  const recording = voice()
  const asked = performance.now()
  if (!(await mayPlay())) return
  const buffer = await recording
  // Too late is worse than not at all: the "Woof!" would be gone.
  if (!buffer || performance.now() - asked > 600) return
  const c = audio()
  const dog = c.createBufferSource()
  dog.buffer = buffer
  dog.playbackRate.value = n % 2 ? 1.07 : 1
  const level = c.createGain()
  level.gain.value = n % 2 ? 1 : 1.15
  dog.connect(level).connect(c.destination)
  dog.start()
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
