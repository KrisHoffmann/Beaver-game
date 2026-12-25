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

/** Small repeatable generator for scenery that must be the same in every game. */
function seeded(seed: number): () => number {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

/** Distance from the village centre, used to keep the middle open. */
const fromCentre = ({ x, y }: Tile): number => Math.hypot((x - 20) / 1.25, y - 14)

const wild = (() => {
  const random = seeded(4711)
  const boulders: Tile[] = [{ x: 13, y: 13 }, { x: 28, y: 16 }]
  const trees: Tile[] = [{ x: 15, y: 10 }, { x: 14, y: 11 }, { x: 24, y: 11 }, { x: 25, y: 12 }, { x: 23, y: 18 }, { x: 13, y: 16 }, { x: 14, y: 18 }, { x: 27, y: 13 }, { x: 15, y: 20 }, { x: 25, y: 20 }]
  for (let y = FIRST_BUILD_ROW; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const tile = { x, y }
      const roll = random()
      const distance = fromCentre(tile)
      if (distance < 6.5 || [...boulders, ...trees].some((t) => sameTile(t, tile))) continue
      if (roll < 0.012) boulders.push(tile)
      else if (roll < 0.02 + Math.min(0.3, Math.max(0, distance - 6) * 0.022)) trees.push(tile)
    }
  }
  return { boulders, trees }
})()

/** Rocks that miners work on. They never run out, and nothing can be built on them. */
export const BOULDERS: readonly Tile[] = wild.boulders
export const WILD_TREES: readonly Tile[] = wild.trees
