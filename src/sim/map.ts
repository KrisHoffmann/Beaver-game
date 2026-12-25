export interface Tile {
  x: number
  y: number
}

export const COLS = 40
export const ROWS = 34
/** The pond lies above this row; the village grows below it. */
export const DAM_ROW = 8
/** The dam closes the valley between these columns. */
export const DAM_LEFT = 10
export const DAM_RIGHT = 29
/** Row directly below the dam: kept free, so leaks can always be reached. */
export const FIRST_BUILD_ROW = DAM_ROW + 2

export const tileIndex = ({ x, y }: Tile): number => y * COLS + x
export const tileAt = (index: number): Tile => ({ x: index % COLS, y: Math.floor(index / COLS) })
export const sameTile = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y
export const isLand = ({ x, y }: Tile): boolean => x >= 0 && x < COLS && y > DAM_ROW && y < ROWS

/** Directions: 0 up, 1 right, 2 down, 3 left. */
export type Dir = 0 | 1 | 2 | 3
export const DIRS: readonly Dir[] = [0, 1, 2, 3]
const DX = [0, 1, 0, -1] as const
const DY = [-1, 0, 1, 0] as const

export const neighbour = ({ x, y }: Tile, dir: Dir): Tile => ({ x: x + DX[dir], y: y + DY[dir] })
export const opposite = (dir: Dir): Dir => ((dir + 2) % 4) as Dir

/** Direction between two adjacent tiles, or null when they do not touch. */
export function dirBetween(a: Tile, b: Tile): Dir | null {
  return DIRS.find((d) => a.x + DX[d] === b.x && a.y + DY[d] === b.y) ?? null
}
