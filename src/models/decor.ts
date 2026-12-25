import { BARRIERS, type DecorKind } from '../sim/catalog'
import { C } from './palette'
import { stoneWalls } from './parts'
import { Vox } from './voxel'

/** `links` says on which sides (0 up, 1 right, 2 down, 3 left) a barrier continues, as bits. */
export function decorModel(kind: DecorKind, links = 0): Vox {
  const v = new Vox()
  if (BARRIERS[kind]) return barrier(v, kind, links || 0b1010)
  if (kind === 'path') {
    for (const [x, z, w, d] of [[0, 0, 4, 3], [5, 0, 5, 4], [0, 4, 3, 5], [4, 5, 6, 2], [4, 8, 3, 2], [8, 8, 2, 2]] as const) v.box(x, 0, z, w, 1, d, x % 2 ? C.stoneLight : C.stone)
  } else if (kind === 'lantern') {
    stoneWalls(v, 3, 0, 3, 4, 1, 4)
    v.box(4, 1, 4, 2, 7, 2, C.bark).box(3, 8, 3, 4, 1, 4, C.iron).box(4, 9, 4, 2, 3, 2, C.glow, 0).box(3, 12, 3, 4, 1, 4, C.iron)
  } else {
    v.box(1, 0, 1, 8, 1, 8, C.dirtDark, 0.1)
    for (const [i, [x, z]] of ([[2, 2], [6, 3], [4, 5], [2, 7], [7, 7]] as const).entries()) {
      v.box(x, 1, z, 1, 2, 1, C.moss).box(x - 1, 2, z, 3, 1, 1, [C.red, C.cream, C.gold][i % 3]!).box(x, 2, z - 1, 1, 1, 3, [C.red, C.cream, C.gold][i % 3]!).set(x, 3, z, C.gold, 0)
    }
  }
  return v
}

function barrier(v: Vox, kind: DecorKind, links: number): Vox {
  const on = (side: number) => (links & (1 << side)) !== 0
  if (kind === 'gate' || kind === 'irongate') {
    const strong = kind === 'irongate'
    // The doors stand across the way that people walk
    const upright = (on(0) || on(2)) && !on(1) && !on(3)
    const put = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => (upright ? v.box(z, y, x, d, h, w, colour) : v.box(x, y, z, w, h, d, colour))
    put(0, 0, 3, 2, 13, 4, C.stone)
    put(8, 0, 3, 2, 13, 4, C.stone)
    put(0, 13, 3, 10, 2, 4, C.bark)
    put(2, 0, 4, 3, 9, 2, strong ? C.iron : C.wood)
    put(5, 0, 4, 3, 9, 2, strong ? C.ironLight : C.plank)
    put(2, 5, 4, 6, 1, 2, strong ? C.gold : C.iron)
    put(4, 15, 4, 2, 2, 2, C.glow)
    return v
  }
  const arms = [[4, 0, 2, 5], [5, 4, 5, 2], [4, 5, 2, 5], [0, 4, 5, 2]] as const
  arms.forEach(([x, z, w, d], side) => {
    if (!on(side)) return
    const across = side % 2 === 0
    if (kind === 'fence') v.box(x + (across ? 0 : 0), 2, z, across ? 1 : w, 1, across ? d : 1, C.plank).box(x, 5, z, across ? 1 : w, 1, across ? d : 1, C.plank)
    else {
      stoneWalls(v, across ? 2 : x, 0, across ? z : 2, across ? 6 : w, 9, across ? d : 6)
      const at = side === 0 || side === 3 ? 0 : 7
      stoneWalls(v, across ? 2 : at, 9, across ? at : 2, across ? 6 : 3, 2, across ? 3 : 6)
    }
  })
  if (kind === 'fence') v.box(3, 0, 3, 3, 7, 3, C.wood).box(4, 7, 4, 1, 1, 1, C.pale)
  else stoneWalls(v, 2, 0, 2, 6, 10, 6)
  if (kind === 'crystalwall') v.box(3, 10, 3, 4, 2, 4, C.gold).box(4, 12, 4, 2, 4, 2, 0x6fd0d8).box(1, 7, 1, 8, 1, 8, 0x8fe0e4)
  if (kind === 'ironwall' || kind === 'crystalwall') {
    v.box(1, 4, 1, 8, 1, 8, C.iron)
    if (kind === 'ironwall') v.box(3, 10, 3, 4, 1, 4, C.iron).box(4, 11, 4, 2, 3, 2, C.ironLight)
    if (on(1)) v.box(8, 4, 1, 2, 1, 8, C.iron)
    if (on(3)) v.box(0, 4, 1, 2, 1, 8, C.iron)
    if (on(0)) v.box(1, 4, 0, 8, 1, 2, C.iron)
    if (on(2)) v.box(1, 4, 8, 8, 1, 2, C.iron)
  }
  return v
}
