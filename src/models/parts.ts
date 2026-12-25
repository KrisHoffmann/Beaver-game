import { C } from './palette'
import { Vox, noise } from './voxel'

/** Wall of stacked logs around an empty inside. */
export function logWalls(v: Vox, x: number, y: number, z: number, w: number, h: number, d: number, colour = C.wood): void {
  for (let j = 0; j < h; j++) {
    const tone = j % 2 ? colour : 0x9c6e45
    v.box(x, y + j, z, w, 1, d, tone, 0.07)
  }
  for (const [cx, cz] of [[x, z], [x + w - 1, z], [x, z + d - 1], [x + w - 1, z + d - 1]] as const) v.box(cx, y, cz, 1, h, 1, C.bark)
}

export function stoneWalls(v: Vox, x: number, y: number, z: number, w: number, h: number, d: number): void {
  for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) for (let k = z; k < z + d; k++) {
    // Irregular courses of two blocks wide
    const roll = noise(Math.floor((i + (j % 2)) / 2), j, Math.floor((k + (j % 2)) / 2))
    v.set(i, j, k, roll < 0.25 ? C.stoneDark : roll > 0.8 ? C.stoneLight : C.stone, 0.04)
  }
}

/** Plaster between dark beams. */
export function timberWalls(v: Vox, x: number, y: number, z: number, w: number, h: number, d: number): void {
  v.box(x, y, z, w, h, d, C.plaster, 0.04)
  v.box(x, y, z, w, 1, d, C.bark).box(x, y + h - 1, z, w, 1, d, C.bark)
  for (const i of [x, x + Math.floor(w / 2), x + w - 1]) v.box(i, y, z, 1, h, 1, C.bark).box(i, y, z + d - 1, 1, h, 1, C.bark)
  for (const k of [z, z + Math.floor(d / 2), z + d - 1]) v.box(x, y, k, 1, h, 1, C.bark).box(x + w - 1, y, k, 1, h, 1, C.bark)
}

/** Pitched roof with its ridge from left to right (`x`) or front to back (`z`). */
export function roof(v: Vox, x: number, y: number, z: number, w: number, d: number, colours: [number, number], ridge: 'x' | 'z' = 'x'): void {
  const span = ridge === 'x' ? d : w
  for (let i = 0; i * 2 < span; i++) {
    const colour = colours[i % 2]!
    if (ridge === 'x') v.box(x, y + i, z + i, w, 1, d - i * 2, colour, 0.09)
    else v.box(x + i, y + i, z, w - i * 2, 1, d, colour, 0.09)
  }
}

export function door(v: Vox, x: number, y: number, z: number, h = 5): void {
  v.box(x - 1, y, z, 5, h + 1, 1, C.bark).box(x, y, z, 3, h, 1, C.dark, 0).box(x, y, z, 3, h, 1, 0x6e4a2c).set(x + 2, y + 2, z, C.gold, 0)
}
/** Lit window in the front or side wall. */
export function pane(v: Vox, x: number, y: number, z: number, side: 'front' | 'side' = 'front'): void {
  if (side === 'front') v.box(x - 1, y - 1, z, 4, 4, 1, C.bark).box(x, y, z, 2, 2, 1, C.glow, 0.03)
  else v.box(x, y - 1, z - 1, 1, 4, 4, C.bark).box(x, y, z, 1, 2, 2, C.glow, 0.03)
}
export function chimney(v: Vox, x: number, y: number, z: number, h: number): void {
  stoneWalls(v, x, y, z, 3, h, 3)
  v.box(x + 1, y + h - 1, z + 1, 1, 1, 1, C.dark, 0)
}
export function barrel(v: Vox, x: number, y: number, z: number): void {
  v.box(x, y, z, 3, 3, 3, C.plank).box(x, y + 1, z, 3, 1, 3, C.iron, 0.03).box(x, y + 2, z, 3, 1, 3, C.wood)
}
export function logPile(v: Vox, x: number, y: number, z: number, length = 6): void {
  for (const [dz, dy] of [[0, 0], [2, 0], [4, 0], [1, 2], [3, 2]] as const) v.box(x, y + dy, z + dz, length, 2, 2, C.bark).box(x + length - 1, y + dy, z + dz, 1, 2, 2, C.pale)
}
export function banner(v: Vox, x: number, y: number, z: number, h: number, colour: number): void {
  v.box(x, y, z, 1, h, 1, C.bark).box(x + 1, y + h - 5, z, 4, 4, 1, colour, 0.05).box(x + 1, y + h - 4, z, 4, 1, 1, C.gold, 0.03)
}

/** Roof colours, light and dark. */
export const THATCH: [number, number] = [C.thatch, C.thatchDark]
export const RED: [number, number] = [C.roof, C.roofDark]
export const TEAL: [number, number] = [C.teal, 0x335b58]
export const SLATE: [number, number] = [C.slate, C.slateDark]
