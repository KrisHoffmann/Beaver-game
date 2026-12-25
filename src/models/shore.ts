import { C } from './palette'
import { banner, pane, stoneWalls } from './parts'
import { crate } from './factories'
import { Vox } from './voxel'

/** A small trading boat with a striped sail. */
export function boatModel(): Vox {
  const v = new Vox()
  v.box(2, 0, 2, 22, 3, 8, C.wood, 0.08).box(0, 2, 3, 2, 3, 6, C.wood).box(24, 2, 3, 3, 3, 6, C.wood).box(27, 3, 4, 2, 3, 4, C.bark)
  v.box(2, 3, 2, 22, 1, 1, C.bark).box(2, 3, 9, 22, 1, 1, C.bark).box(3, 3, 3, 20, 1, 6, C.plank, 0.08)
  v.box(13, 4, 5, 1, 20, 1, C.bark).box(12, 21, 0, 1, 1, 12, C.bark).box(12, 9, 0, 1, 1, 12, C.bark)
  for (let y = 10; y < 21; y++) v.box(12, y, 1, 1, 1, 10, Math.floor(y / 2) % 2 ? C.cream : C.red, 0.04)
  crate(v, 4, 4, 4, 4)
  crate(v, 17, 4, 4, 5)
  return v.box(9, 4, 6, 2, 3, 2, C.plank).box(13, 24, 5, 1, 1, 1, C.gold)
}

/** The colony lighthouse on its rock. Every floor is a gift of all members together. */
export function lighthouseModel(stage: number): Vox {
  const v = new Vox().blob(10, 0, 10, 13, 5, 12, [C.stoneDark, C.stone, C.stoneLight, C.moss], 0.2).cut(-6, -8, -6, 34, 6, 34)
  if (stage === 0) {
    // Only the first stones, and a sign that there is work to do
    stoneWalls(v, 5, 4, 5, 10, 2, 10)
    v.cut(7, 5, 7, 6, 1, 6)
    banner(v, 16, 4, 12, 10, C.gold)
    return crate(v, 1, 4, 13, 4)
  }
  let y = 4
  for (let floor = 0; floor < Math.min(4, stage); floor++) {
    const inset = 3 + floor
    const width = 14 - floor * 2
    if (floor % 2) v.box(inset, y, inset, width, 9, width, C.red, 0.05)
    else if (floor) v.box(inset, y, inset, width, 9, width, C.plaster, 0.05)
    else stoneWalls(v, inset, y, inset, width, 9, width)
    pane(v, 9, y + 4, inset + width - 1)
    y += 9
    v.box(inset - 1, y, inset - 1, width + 2, 1, width + 2, floor === 3 ? C.gold : C.bark)
    y += 1
  }
  if (stage < 5) {
    // Scaffolding shows that it goes on
    for (const [x, z] of [[4, 4], [15, 4], [4, 15], [15, 15]] as const) v.box(x, y, z, 1, 4, 1, C.plank)
    return v
  }
  v.box(7, y, 7, 6, 5, 6, C.glow, 0).box(6, y + 5, 6, 8, 1, 8, C.gold).box(7, y + 6, 7, 6, 2, 6, C.red).box(8, y + 8, 8, 4, 2, 4, C.red).box(9, y + 10, 9, 2, 3, 2, 0x6fd0d8)
  for (const [x, z] of [[6, 6], [13, 6], [6, 13], [13, 13]] as const) v.box(x, y, z, 1, 5, 1, C.iron)
  return v
}

/** A gate over a canal where goods split up. */
export function forkModel(): Vox {
  const v = new Vox()
  for (const [x, z] of [[0, 0], [9, 0], [0, 9], [9, 9]] as const) v.box(x, 0, z, 1, 6, 1, C.bark)
  return v.box(0, 6, 0, 10, 1, 1, C.wood).box(0, 6, 9, 10, 1, 1, C.wood).box(0, 6, 1, 1, 1, 8, C.wood).box(9, 6, 1, 1, 1, 8, C.wood).box(1, 6, 4, 8, 1, 2, C.gold)
}
