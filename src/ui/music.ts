import { useSyncExternalStore } from 'react'
import { audio, ceiling, noise } from './sounds.ts'

/**
 * Three small pieces, composed as they play. The notes are chosen from chords that fit, so they
 * never repeat exactly and never end. Written a little ahead of time, so that a busy phone or a
 * tab in the background does not make them stumble.
 */
export type TrackId = 'morning' | 'steps' | 'rain'
export const TRACKS: { id: TrackId; name: string; kind: string; beat: number }[] = [
  { id: 'morning', name: 'Soft morning', kind: 'Calm', beat: 60 / 66 },
  { id: 'steps', name: 'Puppy steps', kind: 'Upbeat', beat: 60 / 112 },
  { id: 'rain', name: 'Rain on leaves', kind: 'Quiet', beat: 60 / 50 },
]

type Desk = { c: AudioContext; out: GainNode; dry: GainNode; wet: GainNode; nodes: AudioScheduledSourceNode[] }
type Player = { track: TrackId; desk: Desk; timer: number; next: number; step: number }

let player: Player | null = null
let playing: TrackId | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())
export const usePlaying = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => playing)

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)
const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]

/** Loud enough to hear next to Biscuit, soft enough to think. */
const LEVEL = 2.5

/** A room for the notes to ring in. */
function room(c: AudioContext, seconds: number): ConvolverNode {
  const b = c.createBuffer(2, c.sampleRate * seconds, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6
  }
  const r = c.createConvolver()
  r.buffer = b
  return r
}

function open(): Desk {
  const c = audio()
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, c.currentTime)
  out.gain.exponentialRampToValueAtTime(LEVEL, c.currentTime + 1.2)
  const soft = c.createBiquadFilter()
  soft.type = 'lowpass'
  soft.frequency.value = 7200
  out.connect(soft).connect(ceiling(c)).connect(c.destination)
  const dry = c.createGain()
  const wet = c.createGain()
  wet.gain.value = 0.42
  dry.connect(out)
  wet.connect(room(c, 2.6)).connect(out)
  return { c, out, dry, wet, nodes: [] }
}

function note(d: Desk, t: number, hz: number, o: { level: number; attack: number; length: number; shape?: OscillatorType; bright?: number; wet?: number; pan?: number }) {
  const { c } = d
  const voice = c.createOscillator()
  voice.type = o.shape ?? 'sine'
  voice.frequency.value = hz
  voice.detune.value = (Math.random() - 0.5) * 8
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(o.level, t + o.attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.length)
  const f = c.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = o.bright ?? 2400
  const p = c.createStereoPanner()
  p.pan.value = o.pan ?? 0
  voice.connect(f).connect(g).connect(p)
  p.connect(d.dry)
  const send = c.createGain()
  send.gain.value = o.wet ?? 0.5
  p.connect(send).connect(d.wet)
  voice.start(t)
  voice.stop(t + o.length + 0.05)
}

function brush(d: Desk, t: number, level: number, hz: number, length: number) {
  const s = d.c.createBufferSource()
  s.buffer = noise(d.c)
  const f = d.c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = hz
  f.Q.value = 0.8
  const g = d.c.createGain()
  g.gain.setValueAtTime(level, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  s.connect(f).connect(g).connect(d.dry)
  s.start(t, Math.random())
  s.stop(t + length + 0.02)
}

/* Chords as midi notes, from the lowest up. */
const MORNING = [
  [41, 57, 60, 64, 67],
  [40, 55, 59, 62, 67],
  [38, 53, 57, 60, 64],
  [43, 55, 59, 62, 65],
]
const STEPS = [
  [48, 60, 64, 67, 71],
  [45, 60, 64, 67, 69],
  [41, 57, 60, 65, 69],
  [43, 59, 62, 65, 69],
]
const RAIN = [
  [38, 50, 57, 62],
  [34, 50, 53, 58],
  [36, 48, 55, 60],
  [41, 48, 53, 57],
]

/** Writes one step of a piece. A step is half a beat. */
const SCORE: Record<TrackId, (d: Desk, t: number, step: number, beat: number) => void> = {
  morning(d, t, step, beat) {
    const chord = MORNING[Math.floor(step / 8) % MORNING.length]
    if (step % 8 === 0) {
      note(d, t, midi(chord[0]), { level: 0.2, attack: 0.05, length: beat * 4, shape: 'triangle', bright: 420, wet: 0.2 })
      chord.slice(1).forEach((n, i) => note(d, t + i * 0.035, midi(n), { level: 0.062, attack: 0.03, length: beat * 4.2, shape: 'triangle', bright: 1300, pan: (i - 1.5) * 0.25 }))
    }
    if (step % 8 === 4) chord.slice(2).forEach((n, i) => note(d, t + i * 0.03, midi(n), { level: 0.035, attack: 0.02, length: beat * 2, shape: 'triangle', bright: 1100, pan: (i - 1) * 0.3 }))
    if (step % 2 === 1 ? Math.random() < 0.26 : Math.random() < 0.42) note(d, t + Math.random() * 0.02, midi(any(chord.slice(1)) + 12 + any([0, 0, 12])), { level: 0.05, attack: 0.006, length: 1.7, bright: 3200, wet: 0.9, pan: Math.random() - 0.5 })
  },
  steps(d, t, step, beat) {
    const chord = STEPS[Math.floor(step / 8) % STEPS.length]
    const at = step % 8
    if (at === 0 || at === 3 || at === 6) note(d, t, midi(chord[0] + (at === 3 ? 7 : 0)), { level: 0.2, attack: 0.008, length: beat * 0.85, shape: 'triangle', bright: 640, wet: 0.08 })
    if (at % 2 === 1) for (const n of chord.slice(1, 4)) note(d, t, midi(n), { level: 0.04, attack: 0.004, length: 0.22, shape: 'triangle', bright: 2200, wet: 0.25 })
    // The puppy: a pluck that hops up and down the chord.
    const hop = [1, 3, 2, 4, 3, 1, 4, 2][(at + Math.floor(step / 16) * 3) % 8]
    if (at !== 5 && Math.random() < 0.82) note(d, t, midi(chord[hop] + 12), { level: 0.085, attack: 0.003, length: 0.34, bright: 4200, wet: 0.35, pan: at % 2 ? 0.25 : -0.25 })
    if (at % 4 === 0) note(d, t, 74, { level: 0.24, attack: 0.004, length: 0.13, bright: 260, wet: 0 })
    if (at % 4 === 2) brush(d, t, 0.045, 1900, 0.09)
    brush(d, t, at % 2 ? 0.02 : 0.011, 7200, 0.04)
  },
  rain(d, t, step, beat) {
    const chord = RAIN[Math.floor(step / 12) % RAIN.length]
    if (step % 12 === 0) chord.forEach((n, i) => note(d, t + i * 0.3, midi(n), { level: i ? 0.045 : 0.11, attack: 1.7, length: beat * 7, shape: i ? 'sine' : 'triangle', bright: 640, wet: 0.7, pan: (i - 1.5) * 0.3 }))
    if (Math.random() < 0.2) note(d, t + Math.random() * 0.2, midi(any(chord.slice(1)) + 24), { level: 0.028, attack: 0.01, length: 2.4, bright: 2600, wet: 1, pan: Math.random() * 1.2 - 0.6 })
    // Single drops, falling where they like.
    for (let i = 0; i < 5; i++) if (Math.random() < 0.55) drop(d, t + Math.random() * (beat / 2))
  },
}

function drop(d: Desk, t: number) {
  const o = d.c.createOscillator()
  const hz = 900 + Math.random() * 1900
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(hz * 1.7, t + 0.035)
  const g = d.c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.004 + Math.random() * 0.014, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
  const p = d.c.createStereoPanner()
  p.pan.value = Math.random() * 1.6 - 0.8
  o.connect(g).connect(p)
  p.connect(d.dry)
  p.connect(d.wet)
  o.start(t)
  o.stop(t + 0.07)
}

/** The rain itself: soft noise that swells a little, like wind. */
function shower(d: Desk) {
  const { c } = d
  for (const [hz, level, pan] of [
    [900, 0.075, -0.4],
    [2600, 0.032, 0.4],
  ]) {
    const s = c.createBufferSource()
    s.buffer = noise(c)
    s.loop = true
    const f = c.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = hz
    f.Q.value = 0.35
    const g = c.createGain()
    g.gain.value = level
    const wind = c.createOscillator()
    wind.frequency.value = 0.07 + Math.random() * 0.05
    const depth = c.createGain()
    depth.gain.value = level * 0.4
    wind.connect(depth).connect(g.gain)
    const p = c.createStereoPanner()
    p.pan.value = pan
    s.connect(f).connect(g).connect(p).connect(d.dry)
    s.start(0, Math.random())
    wind.start()
    d.nodes.push(s, wind)
  }
}

export function play(track: TrackId) {
  stop()
  const c = audio()
  void c.resume().catch(() => {})
  const desk = open()
  if (track === 'rain') shower(desk)
  const beat = TRACKS.find((x) => x.id === track)!.beat
  const p: Player = { track, desk, timer: 0, next: c.currentTime + 0.12, step: 0 }
  const write = () => {
    // Behind the times, for example after the laptop slept: start fresh instead of catching up.
    if (p.next < c.currentTime - 0.2) p.next = c.currentTime + 0.1
    while (p.next < c.currentTime + 2.4) {
      SCORE[track](desk, p.next, p.step++, beat)
      p.next += beat / 2
    }
  }
  write()
  p.timer = window.setInterval(write, 500)
  player = p
  playing = track
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS.find((x) => x.id === track)!.name, artist: 'Biscuit' })
    navigator.mediaSession.setActionHandler('pause', stop)
    navigator.mediaSession.setActionHandler('stop', stop)
  }
  tell()
}

export function stop() {
  const p = player
  if (!p) return
  player = null
  playing = null
  clearInterval(p.timer)
  const { c, out, nodes } = p.desk
  out.gain.cancelScheduledValues(c.currentTime)
  out.gain.setTargetAtTime(0.0001, c.currentTime, 0.12)
  setTimeout(() => {
    nodes.forEach((n) => n.stop())
    out.disconnect()
  }, 900)
  tell()
}
