import type { PlaceId } from '../sim/lands'
import type { RaiderKind } from '../sim/pack'
import type { Part } from './animals'
import { C } from './palette'
import { Vox } from './voxel'

export type FoxParts = Record<'body' | 'head' | 'tail' | 'legs' | 'legsBack', Part>

/** Foxes in the valley, crawlers in the cave and wolves in the snow. */
export function raiderParts(place: PlaceId, chief: boolean, kind: RaiderKind = 'thief'): FoxParts {
  if (kind === 'boar') return boarParts()
  if (kind === 'badger') return badgerParts()
  if (kind === 'ram') return ramParts()
  return place === 'cave' ? crawlerParts(chief) : foxParts(chief, place === 'snow')
}

/** Foxes run towards +z. The chief is darker and wears a scar and a red scarf. */
function foxParts(chief: boolean, wolf: boolean): FoxParts {
  const [fur, dark, white] = wolf ? (chief ? [0x34373f, 0x1d1f24, 0x8d949c] : [0x6d747d, 0x3c4148, 0xc9ced2]) : chief ? [0x7a3a26, 0x2b2320, 0xb8a78e] : [0xc2632b, 0x3a2a22, C.cream]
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

/** A big beetle with glowing eyes and pincers. */
function crawlerParts(chief: boolean): FoxParts {
  const [shell, edge, leg] = chief ? [0x7a2f4a, 0xc99a3c, 0x2b2320] : [0x3f5a52, 0x5f8a6c, 0x26302c]
  const body = new Vox().blob(0.5, 4, -1, 5, 4.4, 6.5, [edge, shell, shell, shell], 0.1).cut(-6, -2, -9, 14, 4, 18).box(0, 5, -7, 1, 4, 11, edge)
  for (const z of [-5, -2, 1]) body.set(-2, 7, z, C.glow, 0).set(3, 7, z, C.glow, 0)
  const head = new Vox().box(-2, 0, 0, 5, 4, 3, shell).box(-2, 2, 3, 1, 1, 1, C.glow, 0).box(2, 2, 3, 1, 1, 1, C.glow, 0).box(-3, 0, 3, 1, 1, 4, edge).box(3, 0, 3, 1, 1, 4, edge).box(-2, 0, 6, 1, 1, 1, edge).box(2, 0, 6, 1, 1, 1, edge)
  const legs = (odd: number) => {
    const v = new Vox()
    for (let i = 0; i < 3; i++) {
      const side = (i + odd) % 2 ? 1 : -1
      v.box(side > 0 ? 4 : -5, -1, -5 + i * 4, 3, 1, 1, leg).box(side > 0 ? 6 : -5, -4, -5 + i * 4, 1, 4, 1, leg)
    }
    return v
  }
  return {
    body: { vox: body, joint: [0, 0, 0] }, head: { vox: head, joint: [0, 3, 5] }, tail: { vox: new Vox().box(0, 0, -2, 1, 1, 2, edge), joint: [0, 4, -7] },
    legs: { vox: legs(0), joint: [0, 4, 0] }, legsBack: { vox: legs(1), joint: [0, 4, 0] },
  }
}

/** Heavy, with a bristly back and tusks. */
function boarParts(): FoxParts {
  const [hide, dark, snout] = [0x5b4334, 0x33251d, 0xa9776a]
  const body = new Vox().box(-4, 4, -6, 9, 7, 13, hide, 0.08).box(-3, 11, -5, 7, 1, 11, hide, 0.08).box(0, 12, -5, 1, 2, 10, dark).box(-3, 3, -5, 7, 1, 11, dark)
  const head = new Vox().box(-3, 0, 0, 7, 7, 5, hide, 0.08).box(-2, 0, 5, 5, 4, 3, hide).box(-1, 1, 8, 3, 3, 1, snout).set(-1, 2, 9, C.dark, 0).set(1, 2, 9, C.dark, 0)
  head.box(-3, 1, 6, 1, 3, 1, C.cream).box(3, 1, 6, 1, 3, 1, C.cream).box(-4, 6, 1, 2, 3, 1, dark).box(3, 6, 1, 2, 3, 1, dark).box(-3, 4, 5, 1, 1, 1, C.glow, 0).box(3, 4, 5, 1, 1, 1, C.glow, 0)
  return walker(body, head, new Vox().box(0, 0, -3, 1, 1, 3, dark), dark, [0, 5, 7], 3)
}

/** Low and broad, with a striped face and big digging claws. */
function badgerParts(): FoxParts {
  const [fur, dark] = [0x8b8d8f, 0x26262a]
  const body = new Vox().box(-3, 3, -6, 7, 5, 12, fur, 0.08).box(-3, 2, -5, 7, 1, 10, dark).box(-1, 8, -5, 3, 1, 10, 0xb9bbbc)
  const head = new Vox().box(-2, 0, 0, 5, 4, 5, C.cream).box(-1, 0, 5, 3, 2, 3, C.cream).box(0, 1, 8, 1, 1, 1, C.dark, 0).box(-2, 1, 1, 1, 3, 5, dark).box(2, 1, 1, 1, 3, 5, dark)
  head.set(-2, 2, 5, C.glow, 0).set(2, 2, 5, C.glow, 0).box(-3, 3, 0, 1, 2, 2, dark).box(3, 3, 0, 1, 2, 2, dark)
  return walker(body, head, new Vox().box(-1, 0, -4, 3, 2, 4, 0xb9bbbc), dark, [0, 4, 6], 2)
}

/** Woolly, with great curled horns for breaking walls. */
function ramParts(): FoxParts {
  const [wool, dark, horn] = [0xb7ab95, 0x3a302a, 0xc99a5c]
  const body = new Vox().blob(0.5, 8, 0, 5, 4.6, 7, [wool, 0xc9bea8, 0xa3977f], 0.12)
  const head = new Vox().box(-2, 0, 0, 5, 6, 5, dark).box(-1, 0, 5, 3, 3, 2, dark).box(-2, 5, 0, 5, 2, 4, wool).box(-2, 3, 5, 1, 1, 1, C.glow, 0).box(2, 3, 5, 1, 1, 1, C.glow, 0)
  for (const x of [-5, 3]) head.box(x, 5, 0, 3, 3, 3, horn, 0.1).box(x, 3, -3, 3, 5, 3, horn, 0.1).box(x, 0, -2, 3, 3, 3, horn, 0.1).box(x, -1, 1, 3, 3, 4, horn, 0.1)
  return walker(body, head, new Vox().box(-1, 0, -2, 3, 3, 2, wool), dark, [0, 7, 6], 2)
}

function walker(body: Vox, head: Vox, tail: Vox, leg: number, neck: [number, number, number], wide: number): FoxParts {
  const legs = (side: number) => new Vox().box(side * wide, -4, 3, 2, 4, 2, leg).box(-side * wide, -4, -5, 2, 4, 2, leg)
  return {
    body: { vox: body, joint: [0, 0, 0] }, head: { vox: head, joint: neck }, tail: { vox: tail, joint: [0, 6, -6] },
    legs: { vox: legs(-1), joint: [0, 4, 0] }, legsBack: { vox: legs(1), joint: [0, 4, 0] },
  }
}
