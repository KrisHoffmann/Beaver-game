import { C } from './palette'
import { RED, SLATE, TEAL, THATCH, banner, barrel, chimney, door, logPile, logWalls, pane, roof, stoneWalls, timberWalls } from './parts'
import type { RawGood } from '../sim/goods'
import { Vox } from './voxel'

/** A crate with a dark frame, also used as decoration in other buildings. */
export function crate(v: Vox, x: number, y: number, z: number, n = 5): Vox {
  v.box(x, y, z, n, n, n, C.pale, 0.06)
  for (const a of [0, n - 1]) for (const b of [0, n - 1]) v.box(x + a, y + b, z, 1, 1, n, C.wood).box(x, y + a, z + b, n, 1, 1, C.wood).box(x + a, y, z + b, 1, n, 1, C.wood)
  return v
}

/** Carpenters under an open roof, with crates piled up in front. */
export function workshop(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 1, 0, 1, 18, 1, 17)
  if (level === 1) logWalls(v, 2, 1, 2, 16, 7, 8)
  else timberWalls(v, 2, 1, 2, 16, 8, 8)
  const h = level === 1 ? 8 : 9
  for (const x of [2, 17]) v.box(x, 1, 16, 1, h - 1, 1, C.bark)
  roof(v, 0, h, 0, 20, 18, level === 1 ? THATCH : level === 2 ? RED : TEAL)
  // The bench with a half finished crate
  v.box(4, 1, 11, 7, 3, 3, C.wood).box(4, 4, 11, 7, 1, 3, C.plank).box(5, 5, 11, 3, 2, 3, C.pale).box(9, 5, 12, 2, 1, 1, C.ironLight)
  crate(v, 13, 1, 13)
  crate(v, 14, 1, 7, 4)
  if (level >= 2) crate(v, 13, 6, 13, 4)
  if (level >= 3) {
    crate(v, 1, 1, 15)
    banner(v, 9, h + 8, 8, 7, C.red)
  }
  pane(v, 5, 4, 9)
  return v
}

/** Stone walls, a big chimney and a glowing fire. */
export function smithy(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 1, 0, 1, 18, 1, 17)
  stoneWalls(v, 2, 1, 2, 16, 8, 11)
  roof(v, 1, 9, 1, 18, 13, level === 3 ? TEAL : SLATE)
  chimney(v, 3, 9, 3, 11)
  v.box(3, 1, 12, 6, 6, 1, C.stoneDark).box(4, 1, 12, 4, 4, 1, C.dark, 0).box(4, 1, 12, 4, 2, 1, 0xf07a2c, 0.1).box(5, 3, 12, 2, 1, 1, C.glow, 0)
  door(v, 12, 1, 12, 5)
  // Anvil on a block
  v.box(5, 1, 15, 3, 2, 2, C.wood).box(4, 3, 15, 5, 1, 2, C.iron).box(3, 4, 15, 7, 1, 2, C.ironLight)
  barrel(v, 15, 1, 14)
  if (level >= 2) {
    v.box(11, 9, 14, 1, 1, 1, C.iron).box(10, 7, 13, 6, 1, 1, C.iron)
    pane(v, 17, 4, 7, 'side')
  }
  if (level >= 3) chimney(v, 14, 9, 3, 9)
  return v
}

/** A tall hall with a wheel on its front. */
export function wheelwright(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 1, 0, 1, 18, 2, 14)
  if (level === 1) logWalls(v, 2, 2, 2, 16, 9, 12)
  else timberWalls(v, 2, 2, 2, 16, 10, 12)
  roof(v, 0, level === 1 ? 11 : 12, 0, 20, 16, level === 1 ? THATCH : level === 2 ? SLATE : RED, 'z')
  wheel(v, 7, 7, 15, 5)
  v.box(12, 2, 14, 5, 7, 1, C.bark).box(13, 2, 14, 3, 6, 1, C.dark, 0)
  wheel(v, 15, 3, 17, 3)
  logPile(v, 1, 0, 15, 4)
  if (level >= 2) wheel(v, 9, 3, 17, 3)
  if (level >= 3) {
    v.box(9, 22, 8, 2, 3, 2, C.gold)
    banner(v, 1, 9, 15, 8, C.red)
  }
  return v
}

function wheel(v: Vox, cx: number, cy: number, z: number, r: number): void {
  for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) {
    const far = Math.hypot(x, y)
    if (far <= r + 0.3 && far > r - 1.2) v.set(cx + x, cy + y, z, C.wood, 0.05)
    else if (far < 1.2) v.set(cx + x, cy + y, z, C.iron, 0)
    else if (far < r && (x === 0 || y === 0)) v.set(cx + x, cy + y, z, C.pale, 0.04)
  }
}

/** A small crane that lifts goods from the barn onto the water. */
export function dock(level: number): Vox {
  const v = new Vox()
  v.box(0, 0, 0, 10, 1, 10, C.plank, 0.08)
  for (const x of [0, 9]) for (const z of [0, 9]) v.box(x, 0, z, 1, 3, 1, C.bark)
  const h = 9 + level * 2
  v.box(1, 1, 1, 2, h, 2, C.wood).box(1, h, 1, 8, 1, 2, C.wood).box(3, h - 2, 1, 1, 2, 1, C.bark).box(8, h - 5, 1, 1, 5, 1, C.linen)
  v.box(7, h - 6, 1, 2, 1, 2, C.iron)
  crate(v, 5, 1, 5, 4)
  if (level >= 2) crate(v, 1, 1, 6, 3)
  if (level >= 3) v.box(1, h + 1, 1, 2, 1, 2, C.gold).box(0, 2, 0, 10, 1, 1, C.gold)
  return v
}

/** Goods made in these buildings. */
export function madeGood(good: Extract<RawGood, 'crate' | 'tool' | 'wheel'>): Vox {
  const v = new Vox()
  if (good === 'crate') return crate(v, -3, 0, -3, 6)
  if (good === 'wheel') {
    wheel(v, 0, 4, 0, 4)
    return v
  }
  // Hammer and axe, crossed
  for (let i = 0; i < 8; i++) v.box(-4 + i, i, 0, 2, 1, 1, C.plank).box(3 - i, i, 1, 2, 1, 1, C.wood)
  return v.box(2, 6, -1, 4, 3, 3, C.iron).box(-6, 6, 1, 3, 4, 1, C.ironLight)
}

