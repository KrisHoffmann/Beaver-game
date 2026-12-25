import { noise } from '../models/voxel'
import type { PlaceId } from '../sim/lands'
import { COLS, DAM_LEFT, DAM_RIGHT, DAM_ROW, ROWS } from '../sim/map'

/** Ground blocks per tile, and tiles of scenery around the map. */
export const CELLS = 5
export const MARGIN = 9
export const WIDTH = (COLS + 2 * MARGIN) * CELLS
export const DEPTH = (ROWS + 2 * MARGIN) * CELLS
export const BASIN_FLOOR = -0.6

/** Height of rock that was not dug yet. */
export const ROCK_HEIGHT = 1.2

/** Smooth random hills. */
export function hills(x: number, y: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - ix, y - iy].map((t) => t * t * (3 - 2 * t)) as [number, number]
  const top = noise(ix, iy) * (1 - fx) + noise(ix + 1, iy) * fx
  const bottom = noise(ix, iy + 1) * (1 - fx) + noise(ix + 1, iy + 1) * fx
  return top * (1 - fy) + bottom * fy
}
const terrace = (h: number): number => Math.round(h / 0.4) * 0.4

/** Height of the untouched land, with x and y in tiles. */
export function landHeight(x: number, y: number, place: PlaceId): number {
  const bump = hills(x * 0.35, y * 0.35)
  if (y < DAM_ROW + 1) {
    // The lake basin, held between two hills
    const wobble = y > DAM_ROW - 1 ? 0 : (hills(x * 0.2 + 9, y * 0.6) - 0.2) * 2.5
    const inside = Math.min(x - DAM_LEFT, DAM_RIGHT + 1 - x) + wobble
    if (inside > 0 && y > -5.5 + bump * 3) return BASIN_FLOOR
    const beyond = Math.max(0, -y - 3) * 0.25
    return 2.4 + terrace(bump * 1.5 + beyond)
  }
  if (x >= 0 && x < COLS && y < ROWS) return 0
  const away = Math.max(-x, x - COLS, y - ROWS)
  // The cave is closed on all sides.
  if (place === 'cave') return 1.6 + terrace(bump * 1.2)
  return away < 0.6 ? 0 : 0.4 + terrace(away * 0.28 + bump * 1.3)
}
