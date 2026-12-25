import { C } from './palette'
import { banner, stoneWalls } from './parts'
import { Vox } from './voxel'

const HONEY = [0xd9a441, 0xc48a2c, 0xe6bb5c]

/** Big straw beehives on a stand, with bees around them. */
export function hive(level: number): Vox {
  const v = new Vox().box(-1, 0, 1, 12, 1, 9, C.bark).box(-1, 1, 1, 12, 1, 9, C.plank)
  const skep = (x: number, z: number, n: number, y = 2) => {
    for (let i = 0; i < n + 1; i++) {
      const inset = Math.max(0, i - n + 3)
      if (n - inset * 2 > 0) v.box(x + inset, y + i, z + inset, n - inset * 2, 1, n - inset * 2, HONEY[i % 3]!, 0.05)
    }
    v.box(x + Math.floor(n / 2) - 1, y + 1, z + n - 1, 2, 2, 1, C.dark, 0)
  }
  skep(level > 1 ? -1 : 1, 2, level > 1 ? 6 : 7)
  if (level > 1) skep(5, 3, 6)
  if (level > 2) {
    for (const x of [-1, 10]) v.box(x, 2, 1, 1, 9, 1, C.bark)
    v.box(-1, 10, 1, 12, 1, 8, C.plank)
    skep(2, 2, 6, 11)
  }
  for (const [x, y, z] of [[-2, 6, 10], [10, 9, 9], [4, 11 + level, 10]] as const) v.set(x, y, z, 0xffd23c, 0)
  return v
}

/** A big throwing arm on a stone floor. */
export function catapult(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 1, 0, 1, 18, 1, 18)
  const beam = level >= 3 ? C.iron : C.wood
  for (const x of [5, 13]) {
    v.box(x, 1, 2, 2, 2, 16, C.bark).box(x, 3, 8, 2, 9, 2, beam)
    for (let i = 0; i < 5; i++) v.box(x, 3 + i, 4 + i, 2, 1, 1, C.plank).box(x, 3 + i, 14 - i, 2, 1, 1, C.plank)
  }
  v.box(4, 11, 8, 12, 2, 2, C.iron)
  // The arm leans back, with a stone ready in its cup
  for (let i = 0; i < 15; i++) v.box(9, 5 + Math.floor(i * 0.7), 15 - i, 2, 2, 1, C.plank)
  v.box(8, 4, 14, 4, 1, 4, C.bark).box(8, 5, 14, 4, 3, 4, C.stoneLight).box(7, 14, 0, 6, 4, 3, C.stoneDark)
  for (const [x, z] of [[2, 14], [2, 11], [15, 15]] as const) v.box(x, 1, z, 3, 2, 3, C.stoneLight)
  if (level >= 2) banner(v, 16, 1, 3, 13, C.red)
  if (level >= 3) v.box(4, 13, 8, 12, 1, 2, C.gold)
  return v
}

/** A tall brazier that can be seen from everywhere. */
export function beacon(level: number): Vox {
  const v = new Vox()
  const h = 12 + level * 4
  stoneWalls(v, 1, 0, 1, 8, 3, 8)
  stoneWalls(v, 3, 3, 3, 4, h - 3, 4)
  v.box(1, h, 1, 8, 1, 8, level > 1 ? C.gold : C.iron)
  for (const [x, z] of [[1, 1], [8, 1], [1, 8], [8, 8]] as const) v.box(x, h + 1, z, 1, 3, 1, C.iron)
  v.box(2, h + 1, 2, 6, 1, 6, C.bark).box(2, h + 2, 2, 6, 2, 6, 0xe0702c).box(3, h + 4, 3, 4, 2, 4, C.glow, 0).box(4, h + 6, 4, 2, 2, 2, 0xffe08a, 0)
  if (level > 1) banner(v, 5, 6, 7, 9, C.red)
  return v
}
