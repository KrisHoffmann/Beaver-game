import type { Ore } from './goods'
import { COLS, FIRST_BUILD_ROW, ROWS, sameTile, tileIndex, type Tile } from './map'

/** The places where animals live. Each has its own land, storage and raiders. */
export type PlaceId = 'valley' | 'cave' | 'snow'
export const PLACES: readonly PlaceId[] = ['valley', 'cave', 'snow']

/** Rock that miners work on. It never runs out, and nothing can be built on it. */
export interface Deposit extends Tile {
  good: Ore
}
export type PlantKind = 'tree' | 'herb'
export interface Plant extends Tile {
  kind: PlantKind
}
export interface Land {
  deposits: readonly Deposit[]
  plants: readonly Plant[]
  /** Per tile 1 where solid rock has to be dug away first. Empty when there is none. */
  rock: readonly number[]
}

/** Small repeatable generator for scenery that must be the same in every game. */
function seeded(seed: number): () => number {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}
/** Distance from the village centre, used to keep the middle open. */
const fromCentre = ({ x, y }: Tile): number => Math.hypot((x - 20) / 1.25, y - 14)

function wild(seed: number, deposits: Deposit[], plants: Plant[], woods: number, good: Ore, open: number): Land {
  const random = seeded(seed)
  for (let y = FIRST_BUILD_ROW; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const tile = { x, y }
    const roll = random()
    const distance = fromCentre(tile)
    if (distance < open || [...deposits, ...plants].some((t) => sameTile(t, tile))) continue
    if (roll < 0.012) deposits.push({ ...tile, good })
    else if (roll < 0.02 + Math.min(0.3, Math.max(0, distance - 6) * 0.022) * woods) plants.push({ ...tile, kind: 'tree' })
    else if (roll > 0.985) plants.push({ ...tile, kind: 'herb' })
  }
  return { deposits, plants, rock: [] }
}
const trees = (...at: [number, number][]): Plant[] => at.map(([x, y]) => ({ x, y, kind: 'tree' }))
const herbs = (...at: [number, number][]): Plant[] => at.map(([x, y]) => ({ x, y, kind: 'herb' }))

const valley = wild(4711, [{ x: 13, y: 13, good: 'stone' }, { x: 28, y: 16, good: 'stone' }],
  trees([15, 10], [14, 11], [24, 11], [25, 12], [23, 18], [13, 16], [14, 18], [27, 13], [15, 20], [25, 20]), 1, 'stone', 6.5)

const snow = wild(9001, [{ x: 12, y: 12, good: 'stone' }, { x: 29, y: 18, good: 'gold' }, { x: 9, y: 22, good: 'gold' }],
  [...trees([14, 11], [26, 12], [13, 17], [25, 20], [16, 21]), ...herbs([24, 18], [15, 14], [28, 13])], 0.6, 'stone', 6)

/** The cave starts as one hall in solid rock. The deeper down, the harder the rock and the better the ore. */
const cave: Land = {
  deposits: [
    { x: 25, y: 12, good: 'stone' }, { x: 8, y: 16, good: 'iron' }, { x: 32, y: 18, good: 'iron' }, { x: 20, y: 22, good: 'iron' },
    { x: 11, y: 25, good: 'gold' }, { x: 30, y: 26, good: 'gold' }, { x: 6, y: 31, good: 'crystal' }, { x: 21, y: 31, good: 'crystal' }, { x: 35, y: 31, good: 'crystal' },
  ],
  // Giant mushrooms give wood.
  plants: [...trees([14, 11], [15, 14], [26, 14], [24, 10], [17, 16]), ...herbs([23, 16], [14, 13])],
  rock: Array.from({ length: COLS * ROWS }, (_, i) => {
    const [x, y] = [i % COLS, Math.floor(i / COLS)]
    return y >= FIRST_BUILD_ROW - 1 && ((x - 20) / 8) ** 2 + ((y - 12) / 6) ** 2 > 1 ? 1 : 0
  }),
}
for (const { x, y } of cave.deposits) (cave.rock as number[])[tileIndex({ x, y })] = 0

export const LANDS: Record<PlaceId, Land> = { valley, snow, cave }

/** 0 near the entrance of the cave, 1 at the very bottom. */
export const depth = ({ y }: Tile): number => Math.max(0, Math.min(1, (y - 12) / (ROWS - 13)))

/** Ore hidden in the rock of the cave, or plain stone. */
export function veinAt(tile: Tile): Ore {
  const roll = Math.abs(Math.sin(tile.x * 91.7 + tile.y * 47.3) * 9973.1) % 1
  const deep = depth(tile)
  if (deep > 0.65 && roll < 0.1) return 'crystal'
  if (deep > 0.35 && roll > 0.88) return 'gold'
  return roll > 0.45 && roll < 0.58 ? 'iron' : 'stone'
}
