import { C } from './palette'
import { RED, SLATE, TEAL, THATCH, banner, chimney, door, pane, roof, stoneWalls, timberWalls } from './parts'
import { Vox } from './voxel'

/** Moles live under a hill, with more doors and windows every level. */
export function burrow(level: number): Vox {
  const v = new Vox()
  v.blob(10, 0, 9, 9.6, 8 + level * 1.3, 8.5, [C.stoneDark, C.stoneDark, C.stone, C.stoneLight], 0.12).cut(-2, -16, -2, 24, 16, 24)
  stoneWalls(v, 6, 0, 15, 8, 8, 3)
  v.box(8, 0, 17, 4, 6, 1, C.dark, 0).box(8, 0, 18, 4, 1, 1, C.plank).box(9, 6, 18, 2, 1, 1, C.glow, 0)
  if (level >= 2) v.box(2, 3, 14, 3, 3, 2, C.bark).box(3, 4, 16, 1, 1, 1, C.glow, 0)
  if (level >= 3) v.box(15, 3, 14, 3, 3, 2, C.bark).box(16, 4, 16, 1, 1, 1, C.glow, 0)
  if (level >= 4) chimney(v, 12, 8 + level, 5, 6)
  if (level >= 5) v.box(4, 8, 15, 12, 2, 3, C.gold)
  if (level >= 6) v.box(7, 10, 15, 2, 5, 2, 0x6fd0d8).box(11, 10, 15, 2, 4, 2, 0x8fe0e4)
  return v
}
/** Yaks sleep in an open stable with hay. */
export function stable(level: number): Vox {
  const v = new Vox()
  v.box(1, 0, 2, 18, 1, 16, C.dirt)
  if (level > 2) stoneWalls(v, 2, 1, 3, 16, 3, 1)
  v.box(2, level > 2 ? 4 : 1, 3, 16, level > 2 ? 5 : 8, 1, C.wood).box(2, 1, 3, 1, 8, 13, C.wood)
  for (const x of [2, 10, 17]) v.box(x, 1, 15, 1, 8, 1, C.bark)
  v.box(4, 1, 5, 5, 3, 4, C.thatch, 0.12).box(5, 4, 6, 3, 1, 2, C.thatch).box(12, 1, 12, 5, 2, 2, C.bark).box(12, 2, 12, 5, 1, 2, 0x7fae4a)
  roof(v, 0, 9, 1, 20, 17, level < 3 ? [0xdfe6e8, 0xc8d2d6] : level < 5 ? RED : TEAL)
  if (level >= 4) banner(v, 17, 8, 16, 9, C.red)
  if (level >= 5) v.box(8, 17, 9, 4, 1, 2, C.gold)
  if (level >= 6) v.box(9, 18, 9, 2, 5, 1, 0x6fd0d8)
  return v
}
/** Polar bears build with blocks of ice. */
export function den(level: number): Vox {
  const v = new Vox()
  const ice = [0xa9cbd8, 0xc2dde6, 0xd8ebf0, 0xeef6f8]
  v.blob(10, 0, 9, 9.4, 9 + level * 0.8, 8.8, ice, 0.05).cut(-2, -16, -2, 24, 16, 24)
  v.box(6, 0, 15, 8, 7, 4, 0xc2dde6, 0.05).box(8, 0, 18, 4, 5, 1, C.dark, 0).box(7, 7, 15, 6, 1, 4, 0xeef6f8)
  if (level >= 2) v.box(8, 5, 19, 4, 1, 1, C.glow, 0)
  if (level >= 3) banner(v, 3, 0, 17, 13, C.blue)
  if (level >= 4) banner(v, 15, 0, 17, 13, C.blue)
  if (level >= 5) v.box(6, 8, 18, 8, 1, 1, C.gold)
  if (level >= 6) v.box(9, 9 + level, 8, 2, 6, 2, 0x6fd0d8)
  return v
}
/** The guild hall: long timber house with the signs of all trades. */
export function guild(level: number): Vox {
  const v = new Vox()
  stoneWalls(v, 1, 0, 2, 18, 4, 14)
  timberWalls(v, 1, 4, 2, 18, 4 + level, 14)
  roof(v, -1, 8 + level, 0, 22, 18, level === 1 ? THATCH : level === 2 ? TEAL : SLATE)
  door(v, 9, 1, 16, 6)
  for (const x of [4, 14]) pane(v, x, 6, 15)
  banner(v, 2, 3, 17, 9, C.red)
  banner(v, 14, 3, 17, 9, C.blue)
  chimney(v, 15, 9 + level, 3, 9)
  if (level === 3) v.box(8, 20, 8, 4, 1, 2, C.gold).box(9, 21, 8, 2, 3, 2, C.gold)
  return v
}
