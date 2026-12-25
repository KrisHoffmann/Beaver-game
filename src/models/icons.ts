import { C } from './palette'
import { stoneWalls } from './parts'
import { Vox } from './voxel'

/** Tools for the buttons, in the same blocks as the world. */
export const TOOL_ICONS = {
  build: () => new Vox().box(0, 0, 0, 2, 11, 2, C.wood).box(-4, 10, -1, 9, 4, 4, C.iron).box(-5, 10, -1, 1, 4, 4, C.ironLight).box(5, 11, 0, 2, 3, 2, C.ironLight),
  dig: () => new Vox().box(0, 5, 0, 1, 10, 1, C.wood).box(-1, 15, 0, 3, 1, 1, C.wood).box(-2, 0, 0, 5, 5, 1, C.ironLight).box(-1, -1, 0, 3, 1, 1, C.iron).box(0, 2, 1, 1, 3, 1, C.iron),
  clear: () => new Vox().box(0, 0, 0, 1, 14, 1, C.wood).box(-5, 12, 0, 11, 2, 1, C.iron).box(-7, 11, 0, 2, 2, 1, C.ironLight).box(6, 11, 0, 2, 2, 1, C.ironLight).box(-8, 9, 0, 1, 2, 1, C.ironLight).box(8, 9, 0, 1, 2, 1, C.ironLight),
  dam: () => {
    const v = new Vox().box(0, 0, 0, 16, 7, 3, 0x3f8fa3)
    for (let i = 0; i < 4; i++) v.box(0, i * 3, 3, 16, 3, 5 - i, i % 2 ? C.wood : 0x9c6e45).box(5 + i * 2, i * 3, 7 - i, 1, 2, 1, C.pale)
    stoneWalls(v, 1, 0, 4, 3, 13, 5)
    stoneWalls(v, 12, 0, 4, 3, 13, 5)
    return v
  },
} satisfies Record<string, () => Vox>
