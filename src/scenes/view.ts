import type { Dir, Tile } from '../sim/map'

export const TILE = 48
export const MAP_W = 8 * TILE
/** Bottom of the dam wall, where the land begins. */
export const DAM_FOOT = 4 * TILE
/** Sharp drawing on high-density phone screens. */
export const RES = Math.min(3, Math.max(1, window.devicePixelRatio || 1))

export interface Point {
  x: number
  y: number
}

export const centre = ({ x, y }: Tile): Point => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE })

const OUT: readonly Point[] = [{ x: 0, y: -24 }, { x: 24, y: 0 }, { x: 0, y: 24 }, { x: -24, y: 0 }]
/** Middle of one side of a tile. */
export function edge(tile: Tile, dir: Dir): Point {
  const c = centre(tile)
  return { x: c.x + OUT[dir]!.x, y: c.y + OUT[dir]!.y }
}

/** Point on the smooth curve that water follows through a canal tile; t runs from 0 to 1. */
export function flowPoint(tile: Tile, from: Dir, to: Dir, t: number): Point {
  const [a, b, c] = [edge(tile, from), centre(tile), edge(tile, to)]
  const mix = (p: number, q: number, r: number) => (1 - t) ** 2 * p + 2 * (1 - t) * t * q + t * t * r
  return { x: mix(a.x, b.x, c.x), y: mix(a.y, b.y, c.y) }
}

/** Repeatable random numbers, so scenery stays in place between repaints. */
export function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}
