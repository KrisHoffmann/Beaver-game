import { C } from './palette'
import { banner, stoneWalls } from './parts'
import { Vox } from './voxel'

/** The mouth of a tunnel, or the gate of a walled road. It stands two tiles wide against the hills. */
export function portalModel(kind: 'tunnel' | 'road', level: number): Vox {
  const v = new Vox()
  if (kind === 'road') {
    stoneWalls(v, 0, 0, 0, 6, 17, 7)
    stoneWalls(v, 16, 0, 0, 6, 17, 7)
    v.box(6, 11, 1, 10, 4, 5, C.stone, 0.08).box(6, 0, 0, 10, 11, 1, C.dark, 0)
    for (const x of [0, 4, 16, 20]) v.box(x, 17, 0, 2, 2, 7, C.stoneLight)
    for (const x of [7, 10, 13]) v.box(x, 15, 1, 2, 2, 5, C.stoneLight)
    banner(v, 1, 3, 7, 14, C.red)
    banner(v, 17, 3, 7, 14, C.red)
    return v
  }
  v.blob(11, 2, 1, 12, 14, 5, [C.stoneDark, C.stoneDark, C.stone, C.stoneLight], 0.12).cut(-4, -16, -8, 32, 16, 24)
  v.cut(5, 0, 2, 12, 11, 12).box(5, 0, 1, 12, 11, 1, C.dark, 0)
  const beam = level === 1 ? C.wood : level === 2 ? C.stoneLight : C.iron
  v.box(4, 0, 5, 2, 12, 2, beam).box(16, 0, 5, 2, 12, 2, beam).box(3, 11, 5, 16, 2, 2, beam)
  v.box(3, 7, 7, 1, 2, 1, C.glow, 0).box(18, 7, 7, 1, 2, 1, C.glow, 0)
  if (level === 3) v.box(9, 13, 5, 4, 2, 2, C.gold)
  return v
}
