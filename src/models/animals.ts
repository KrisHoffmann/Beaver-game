import type { Job } from '../sim/beaver'
import { C } from './palette'
import { Vox } from './voxel'

/** One moving part of an animal: its blocks, and the joint around which it turns. */
export interface Part {
  vox: Vox
  joint: [number, number, number]
}
export type BeaverParts = Record<'body' | 'head' | 'tail' | 'armLeft' | 'armRight' | 'legLeft' | 'legRight', Part>

const SHIRT: Record<Job, number> = { helper: C.linen, builder: 0x6f7f4a, lumberjack: C.red, miner: C.blue, guard: 0x59636b }

/** Beavers look towards the viewer (+z) and stand on y = 0. */
export function beaverParts(job: Job, tier: 1 | 2 | 3, grown: boolean): BeaverParts {
  const shirt = SHIRT[job]
  const body = new Vox().box(-4, 3, -3, 8, 8, 6, C.fur).box(-3, 4, 3, 6, 5, 1, C.furLight).box(-4, 3, -3, 8, 1, 1, C.furDark)
  if (grown) {
    body.box(-4, 5, -3, 8, 6, 6, shirt, 0.05).box(-4, 6, 3, 8, 4, 1, shirt, 0.05).box(-4, 5, -3, 8, 1, 7, C.bark)
    if (job === 'lumberjack') for (const y of [7, 9]) body.box(-4, y, -3, 8, 1, 7, 0x5e241d)
    body.set(0, 5, 3, C.gold, 0)
  }
  if (grown && tier >= 2) {
    // Leather vest with straps
    body.box(-4, 6, -3, 2, 5, 7, 0x6b4427).box(2, 6, -3, 2, 5, 7, 0x6b4427).box(-5, 10, -2, 3, 1, 4, 0x7d5232).box(2, 10, -2, 3, 1, 4, 0x7d5232)
  }
  if (grown && tier === 3) {
    // Iron shoulders, golden trim and a cape
    body.box(-6, 10, -3, 4, 2, 6, C.ironLight).box(2, 10, -3, 4, 2, 6, C.ironLight).box(-6, 9, -3, 1, 1, 6, C.gold).box(5, 9, -3, 1, 1, 6, C.gold)
    body.box(-4, 2, -4, 8, 9, 1, 0x7c2d2a).box(-4, 2, -4, 8, 1, 1, C.gold)
  }

  const head = new Vox().box(-4, 0, -3, 8, 7, 7, C.fur).box(-5, 1, -1, 1, 3, 4, C.furLight).box(4, 1, -1, 1, 3, 4, C.furLight)
  head.box(-3, 0, 4, 6, 4, 1, C.furLight).box(-2, 1, 5, 4, 2, 1, C.furLight).box(-1, 3, 4, 2, 1, 2, C.dark, 0)
  head.box(-1, -1, 5, 2, 2, 1, C.cream, 0.02)
  head.box(-3, 4, 4, 1, 2, 1, C.dark, 0).box(2, 4, 4, 1, 2, 1, C.dark, 0).set(-3, 5, 4, 0x6b5a4c, 0).set(2, 5, 4, 0x6b5a4c, 0)
  head.box(-5, 6, -1, 2, 2, 2, C.furDark).box(3, 6, -1, 2, 2, 2, C.furDark)
  if (grown) hat(head, job, tier)

  const arm = () => {
    const v = new Vox().box(-1, -6, -1, 2, 6, 3, C.fur).box(-1, -6, -1, 2, 2, 3, C.furDark)
    if (grown) v.box(-1, -3, -1, 2, 3, 3, shirt, 0.05)
    if (grown && tier === 3) v.box(-1, -4, -1, 2, 1, 3, C.gold)
    return v
  }
  const right = arm()
  const left = arm()
  if (grown && job === 'guard') left.box(-3, -8, -3, 1, 8, 8, tier === 3 ? C.gold : C.wood).box(-4, -5, 0, 1, 2, 2, C.iron)
  if (grown) tool(right, job, tier)
  const leg = () => new Vox().box(-1, -3, -1, 3, 3, 3, C.furDark).box(-1, -3, 2, 3, 1, 2, C.tail)
  const tail = new Vox().box(-3, 0, -9, 6, 1, 8, C.tail).box(-2, 0, -10, 4, 1, 1, C.tail).box(-1, 0, -1, 2, 2, 2, C.furDark)
  for (let z = -9; z < -2; z += 2) tail.box(-3, 0, z, 6, 1, 1, 0x4e3c33)
  return {
    body: { vox: body, joint: [0, 0, 0] },
    head: { vox: head, joint: [0, 11, 0] },
    tail: { vox: tail, joint: [0, 4, -3] },
    armLeft: { vox: left, joint: [-5, 10, 0] },
    armRight: { vox: right, joint: [5, 10, 0] },
    legLeft: { vox: leg(), joint: [-3, 3, 0] },
    legRight: { vox: leg(), joint: [2, 3, 0] },
  }
}

function hat(v: Vox, job: Job, tier: number): void {
  const metal = tier === 3 ? C.gold : tier === 2 ? C.iron : 0x8a6a45
  if (job === 'builder') v.box(-4, 7, -3, 8, 2, 7, metal).box(-3, 9, -2, 6, 1, 5, metal).box(-4, 7, 4, 8, 1, 2, metal)
  else if (job === 'lumberjack') v.box(-4, 6, -3, 8, 2, 7, tier === 3 ? 0x7c2d2a : 0x4a3a2c).box(-3, 8, -2, 6, 1, 5, tier > 1 ? C.red : 0x5e4a38)
  else if (job === 'miner') v.box(-4, 6, -3, 8, 3, 7, tier === 1 ? C.stoneDark : metal).box(-1, 7, 4, 2, 2, 1, C.glow, 0)
  else if (job === 'guard') v.box(-4, 6, -3, 8, 3, 7, tier === 1 ? 0x6b4427 : metal).box(-1, 4, 5, 1, 3, 1, tier === 1 ? 0x6b4427 : metal).box(-1, 9, -3, 2, 2, 7, C.red)
  else if (tier > 1) v.box(-4, 6, -3, 8, 1, 7, tier === 3 ? C.gold : 0x6b4427)
}

/** Held in front of the paw, pointing forward. */
function tool(v: Vox, job: Job, tier: number): void {
  if (job === 'helper') return
  const head = tier === 3 ? C.gold : tier === 2 ? C.ironLight : C.stoneDark
  v.box(0, -6, 0, 1, 1, 9, C.wood)
  if (job === 'guard') v.box(0, -6, -5, 1, 1, 17, C.wood).box(-1, -6, 11, 3, 1, 2, head).box(0, -6, 13, 1, 1, 2, C.ironLight)
  if (job === 'builder') v.box(-1, -8, 7, 3, 5, 2, head)
  if (job === 'lumberjack') v.box(0, -9, 6, 1, 4, 3, head).box(0, -10, 5, 1, 1, 5, C.ironLight)
  if (job === 'miner') v.box(0, -10, 7, 1, 9, 1, head).box(0, -10, 6, 1, 2, 1, head).box(0, -3, 6, 1, 2, 1, head)
}

export type FoxParts = Record<'body' | 'head' | 'tail' | 'legs' | 'legsBack', Part>
/** Foxes run towards +z. The chief is darker and wears a scar and a red scarf. */
export function foxParts(chief: boolean): FoxParts {
  const [fur, dark, white] = chief ? [0x7a3a26, 0x2b2320, 0xb8a78e] : [0xc2632b, 0x3a2a22, C.cream]
  const body = new Vox().box(-2, 4, -5, 5, 5, 11, fur).box(-1, 3, -4, 3, 1, 9, white).box(-1, 4, 6, 3, 3, 1, white)
  if (chief) body.box(-3, 7, 4, 7, 2, 3, C.red)
  const head = new Vox().box(-3, 0, 0, 7, 5, 5, fur).box(-1, 0, 5, 3, 2, 3, white).box(0, 1, 8, 1, 1, 1, C.dark, 0).box(-3, 0, 4, 2, 2, 1, white).box(2, 0, 4, 2, 2, 1, white)
  head.box(-3, 5, 1, 2, 3, 2, fur).box(2, 5, 1, 2, 3, 2, fur).set(-3, 7, 1, dark).set(3, 7, 1, dark).box(-2, 3, 5, 1, 1, 1, C.glow, 0).box(2, 3, 5, 1, 1, 1, C.glow, 0)
  if (chief) head.box(1, 4, 4, 1, 1, 1, white).box(1, 2, 4, 1, 1, 1, white)
  const tail = new Vox().box(-1, 0, -4, 3, 3, 4, fur).box(-2, 0, -9, 5, 4, 5, fur).box(-1, 1, -12, 3, 2, 3, white)
  // Opposite legs move together
  const legs = (left: number) => new Vox().box(left, -4, 3, 2, 4, 2, dark).box(1 - left - 2 + 1, -4, -5, 2, 4, 2, dark)
  return {
    body: { vox: body, joint: [0, 0, 0] }, head: { vox: head, joint: [0, 7, 5] }, tail: { vox: tail, joint: [0, 6, -5] },
    legs: { vox: legs(-2), joint: [0, 4, 0] }, legsBack: { vox: legs(1), joint: [0, 4, 0] },
  }
}

/** Olive floats on her back with a fish. Her head points to the right (+x). */
export function otterModel(): Vox {
  const [brown, dark, belly] = [0x6a4a37, 0x4e3629, 0xc4ab86]
  const v = new Vox().box(-9, 0, -3, 16, 4, 7, brown).box(-7, 4, -2, 13, 1, 5, belly).box(-15, 1, -1, 7, 2, 3, dark)
  v.box(-10, 3, -4, 3, 4, 3, dark).box(-10, 3, 2, 3, 4, 3, dark)
  v.box(7, 1, -4, 7, 7, 8, brown).box(9, 8, -3, 4, 1, 6, belly).box(13, 2, -3, 1, 5, 6, belly)
  v.box(10, 8, -4, 2, 1, 1, C.dark, 0).box(10, 8, 3, 2, 1, 1, C.dark, 0).box(12, 9, -1, 1, 1, 2, C.dark, 0)
  v.box(7, 5, -5, 2, 2, 1, dark).box(7, 5, 4, 2, 2, 1, dark)
  v.box(1, 5, -3, 2, 2, 2, dark).box(1, 5, 2, 2, 2, 2, dark)
  return v.box(-1, 5, -1, 5, 2, 3, C.fish).box(-3, 5, 0, 2, 3, 1, 0x9c4f26)
}
