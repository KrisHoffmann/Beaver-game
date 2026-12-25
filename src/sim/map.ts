export type BuildingKind = 'trees' | 'berries' | 'otter' | 'sawmill' | 'storage' | 'kitchen' | 'hut'
export interface Tile {
  x: number
  y: number
}

/** The pond fills the rows above the dam; canals and buildings go below it. */
export const DAM_ROW = 3

const GROUND = [
  '...B...O',
  '.T..R...',
  '....R.H.',
  '..RR...K',
  '.S......',
  '......T.',
  '.F.R....',
  '.....S..',
  '.T......',
]

export const COLS = 8
export const ROWS = DAM_ROW + 1 + GROUND.length

const KINDS: Record<string, BuildingKind> = {
  T: 'trees',
  F: 'berries',
  O: 'otter',
  S: 'sawmill',
  H: 'storage',
  K: 'kitchen',
  B: 'hut',
}

export const tileIndex = ({ x, y }: Tile): number => y * COLS + x
export const tileAt = (index: number): Tile => ({ x: index % COLS, y: Math.floor(index / COLS) })

function symbol({ x, y }: Tile): string | undefined {
  return GROUND[y - DAM_ROW - 1]?.[x]
}

export function buildingAt(tile: Tile): BuildingKind | null {
  return KINDS[symbol(tile) ?? ''] ?? null
}

export const isRock = (tile: Tile): boolean => symbol(tile) === 'R'
export const isSource = (kind: BuildingKind | null): boolean =>
  kind === 'trees' || kind === 'berries' || kind === 'otter'

/** Buildings that canals can connect to. The kitchen works straight from storage. */
export function machineAt(tile: Tile): BuildingKind | null {
  const kind = buildingAt(tile)
  return kind === 'hut' || kind === 'kitchen' ? null : kind
}

export const canDig = (tile: Tile): boolean => symbol(tile) === '.'

export const HUT_TILE: Tile = { x: 3, y: DAM_ROW + 1 }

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
