import type { Good } from '../sim/goods'
import { C } from './palette'
import { Vox } from './voxel'

/** Two pines, an oak and a birch, in blocks of a tenth of a tile. */
export function treeModel(variant: number): Vox {
  const v = new Vox()
  if (variant < 2) {
    const tall = 17 + variant * 4
    v.box(-1, 0, -1, 2, 6, 2, C.bark)
    for (let y = 4; y < tall; y++) {
      // Layered skirts that get narrower towards the top
      const left = (tall - y) / (tall - 4)
      const r = left * 5.4 * (0.72 + 0.42 * ((tall - y) % 4) / 4) + 0.6
      for (let x = -6; x <= 5; x++) for (let z = -6; z <= 5; z++) {
        if (Math.hypot(x + 0.5, z + 0.5) < r) v.set(x, y, z, C.pine[Math.min(3, Math.floor((1 - left) * 2 + ((tall - y) % 4 === 0 ? 2 : ((x * z) & 1))))]!, 0.07)
      }
    }
  } else if (variant === 2) {
    v.box(-1, 0, -1, 3, 9, 3, C.bark).box(-2, 0, 0, 5, 1, 1, C.bark).box(0, 0, -2, 1, 1, 5, C.bark)
    v.blob(0, 13, 0, 6.6, 5, 6.4, C.leaf).blob(-3, 10, 2, 4, 3.2, 4, C.leaf).blob(3, 11, -2, 4.2, 3.4, 4, C.leaf)
  } else {
    v.box(0, 0, 0, 2, 11, 2, C.cream).box(0, 3, 0, 2, 1, 1, C.dark).box(1, 6, 0, 1, 1, 2, C.dark).box(0, 9, 1, 2, 1, 1, C.dark)
    v.blob(1, 13, 1, 4.4, 6, 4.4, [0x71832f, 0x8c9a38, 0xa9ab45, 0xc2b957])
  }
  return v
}
export const TREE_VARIANTS = 4

export const stumpModel = (): Vox =>
  new Vox().box(-2, 0, -1, 4, 2, 3, C.bark).box(-1, 0, -2, 3, 2, 5, C.bark).box(-1, 2, -1, 3, 1, 3, C.pale).set(0, 2, 0, C.wood)

export function boulderModel(variant: number): Vox {
  const tones = [C.stoneDark, C.stone, C.stone, C.stoneLight]
  const v = new Vox()
  if (variant === 0) v.blob(5, 1, 5, 5.2, 6, 4.8, tones, 0.3).blob(8, 0, 7, 3, 3.6, 3, tones, 0.3)
  else v.blob(4, 1, 4, 4, 7.6, 4, tones, 0.35).blob(7, 0, 6, 3.6, 4.6, 3.8, tones, 0.3)
  v.cut(-6, -12, -6, 24, 12, 24)
  // Ore glints, so it reads as something to mine
  v.box(4, 3, 8, 2, 1, 1, 0xc9c4b2).box(2, 5, 6, 1, 1, 2, 0xc9c4b2)
  return v.box(1, 0, 8, 3, 1, 2, C.moss)
}

export function tuftModel(kind: 'grass' | 'flower' | 'reed'): Vox {
  const v = new Vox()
  if (kind === 'grass') return v.box(0, 0, 0, 1, 3, 1, 0x86a34a).box(-1, 0, 1, 1, 2, 1, 0x758f3e).box(1, 0, -1, 1, 2, 1, 0x93ad52)
  if (kind === 'flower') return v.box(0, 0, 0, 1, 2, 1, C.moss).set(0, 2, 0, 0xe3d9b0).set(2, 1, 1, 0xd9b44a).box(2, 0, 1, 1, 1, 1, C.moss)
  return v.box(0, 0, 0, 1, 8, 1, 0x6f8a3f).box(2, 0, 1, 1, 6, 1, 0x7f9a48).box(-1, 0, 2, 1, 9, 1, 0x65803a).box(0, 6, 0, 1, 3, 1, C.bark).box(-1, 7, 2, 1, 3, 1, C.bark)
}

/** Goods as they float, are carried and appear in the interface. */
export function goodModel(good: Good): Vox {
  const v = new Vox()
  switch (good) {
    case 'log': return v.box(-4, 0, -2, 8, 4, 4, C.bark).cut(-4, 0, -2, 8, 1, 1).cut(-4, 3, -2, 8, 1, 1).cut(-4, 0, 1, 8, 1, 1).cut(-4, 3, 1, 8, 1, 1).box(3, 1, -1, 1, 2, 2, C.pale).box(-4, 1, -1, 1, 2, 2, C.pale)
    case 'plank': return v.box(-4, 0, -2, 8, 1, 2, C.plank).box(-4, 0, 1, 8, 1, 2, C.pale).box(-3, 1, -1, 8, 1, 2, C.pale).box(-4, 1, 1, 8, 1, 1, C.plank).box(-4, 2, -1, 8, 1, 2, C.plank)
    case 'stone': return v.blob(0, 1, 0, 3.6, 3, 3, [C.stoneDark, C.stone, C.stoneLight], 0.2).cut(-5, -4, -5, 10, 4, 10).box(2, 0, 1, 2, 2, 2, C.stoneLight)
    case 'fish': return v.box(-3, 0, -1, 6, 3, 2, C.fish).box(-2, 0, -1, 4, 1, 2, C.cream).box(3, 0, 0, 1, 2, 1, C.fish).box(4, -0, 0, 1, 3, 1, 0x9c4f26).set(-3, 2, 0, C.dark, 0).set(-3, 2, -1, C.dark, 0).box(-1, 3, 0, 2, 1, 1, 0x9c4f26)
    case 'berry': return v.box(-2, 0, -1, 2, 2, 2, C.berry).box(1, 0, -1, 2, 2, 2, 0x6f50a8).box(0, 0, 1, 2, 2, 2, 0x7a55c0).box(-1, 2, 0, 2, 2, 2, C.berry).box(0, 4, 0, 2, 1, 1, C.moss)
    case 'pie': return v.box(-3, 0, -3, 7, 1, 7, C.iron).box(-4, 1, -4, 9, 1, 9, 0xa8702f).box(-3, 2, -3, 7, 1, 7, 0xd29a4a).box(-1, 3, -1, 3, 1, 3, 0xd9a859).set(0, 3, 0, C.dark)
    case 'jam': return v.box(-2, 0, -2, 5, 5, 5, 0x5c3a86).box(-1, 1, 2, 3, 2, 1, C.cream).box(-2, 5, -2, 5, 1, 5, C.red).box(-1, 6, -1, 3, 1, 3, C.red)
  }
}
export const heartModel = (): Vox =>
  new Vox().box(-3, 3, 0, 3, 2, 2, C.red).box(1, 3, 0, 3, 2, 2, C.red).box(-3, 2, 0, 7, 2, 2, C.red).box(-2, 1, 0, 5, 1, 2, C.red).box(-1, 0, 0, 3, 1, 2, C.red).box(0, -1, 0, 1, 1, 2, C.red).set(-2, 4, 1, 0xd9786a)
