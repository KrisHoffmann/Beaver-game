/** Small sounds made in code, so there are no audio files to load. */
const KEY = 'beaver-game-muted'
let context: AudioContext | null = null
let muted = false
try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  // No storage: start with sound on.
}

export const isMuted = (): boolean => muted
export function toggleMute(): void {
  muted = !muted
  try {
    localStorage.setItem(KEY, muted ? '1' : '0')
  } catch {
    // The choice then only lasts until the page closes.
  }
}

/** Browsers only allow sound after the first touch. */
export function unlockSound(): void {
  context ??= typeof AudioContext === 'undefined' ? null : new AudioContext()
  if (context?.state === 'suspended') void context.resume().catch(() => undefined)
}

function note(from: number, to: number, length: number, volume: number, delay = 0, type: OscillatorType = 'sine'): void {
  if (!context || muted || context.state !== 'running') return
  const start = context.currentTime + delay
  const tone = context.createOscillator()
  const gain = context.createGain()
  tone.type = type
  tone.frequency.setValueAtTime(from, start)
  tone.frequency.exponentialRampToValueAtTime(to, start + length)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  tone.connect(gain).connect(context.destination)
  tone.start(start)
  tone.stop(start + length + 0.02)
}

const melody = (notes: number[], gap: number, volume: number) =>
  notes.forEach((hz, i) => note(hz, hz, 0.28, volume, i * gap, 'triangle'))

export const sfx = {
  tap: () => note(520, 760, 0.07, 0.07),
  dig: () => note(210, 95, 0.09, 0.13, 0, 'triangle'),
  splash: () => [0, 0.05, 0.1].forEach((d, i) => note(900 - i * 180, 320, 0.13, 0.05, d)),
  store: () => note(640, 960, 0.06, 0.022),
  hammer: () => note(300, 130, 0.05, 0.02, 0, 'square'),
  chop: () => note(190, 90, 0.05, 0.03, 0, 'triangle'),
  pick: () => note(1500, 900, 0.04, 0.012, 0, 'triangle'),
  howl: () => [0, 0.55].forEach((d) => note(330, 620, 0.5, 0.07, d)),
  throw: () => note(420, 180, 0.12, 0.04, 0, 'triangle'),
  yelp: () => note(1100, 500, 0.14, 0.06),
  squeak: () => [0, 0.11].forEach((d) => note(760, 1240, 0.09, 0.07, d)),
  no: () => note(240, 180, 0.13, 0.07, 0, 'triangle'),
  good: () => melody([523, 659, 784], 0.08, 0.08),
  great: () => melody([392, 523, 659, 784, 1047], 0.11, 0.1),
}
