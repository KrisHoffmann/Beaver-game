import { isActive, type BaseState, type Building } from './base'
import { BUILDINGS } from './catalog'
import { RAW_GOODS, type RawGood } from './goods'
import { neighbour, opposite, tileIndex, type Dir, type Tile } from './map'

export interface Recipe {
  takes: readonly RawGood[]
  makes: readonly RawGood[]
}

export const RECIPES: Record<Building['kind'], Recipe> = {
  nursery: { takes: [], makes: ['log'] },
  berries: { takes: [], makes: ['berry'] },
  holt: { takes: [], makes: ['fish'] },
  sawmill: { takes: ['log'], makes: ['plank'] },
  barn: { takes: RAW_GOODS, makes: [] },
  kitchen: { takes: [], makes: [] },
  lodge: { takes: [], makes: [] },
  tower: { takes: [], makes: [] },
  hive: { takes: [], makes: [] },
  catapult: { takes: [], makes: [] },
  beacon: { takes: [], makes: [] },
  guild: { takes: [], makes: [] },
  burrow: { takes: [], makes: [] },
  stable: { takes: [], makes: [] },
  den: { takes: [], makes: [] },
  walrus: { takes: [], makes: ['clam'] },
  workshop: { takes: ['plank'], makes: ['crate'] },
  smithy: { takes: ['iron', 'log'], makes: ['tool'] },
  wheelwright: { takes: ['crate', 'tool'], makes: ['wheel'] },
  // The player chooses what a dock ships.
  dock: { takes: [], makes: RAW_GOODS },
}

export interface Door {
  /** Tile just outside the building. */
  tile: Tile
  /** Direction from the building to that tile. */
  dir: Dir
}

/** All places around a building where a canal can connect, clockwise from the top left. */
export function doors({ x, y, kind }: Building): Door[] {
  const { size } = BUILDINGS[kind]
  const steps = Array.from({ length: size }, (_, i) => i)
  const from = (tile: Tile, dir: Dir): Door => ({ tile: neighbour(tile, dir), dir })
  return [
    ...steps.map((i) => from({ x: x + i, y }, 0)),
    ...steps.map((i) => from({ x: x + size - 1, y: y + i }, 1)),
    ...steps.map((i) => from({ x: x + size - 1 - i, y: y + size - 1 }, 2)),
    ...steps.map((i) => from({ x, y: y + size - 1 - i }, 3)),
  ]
}

/** Places where canals bring things in or carry things out. */
export function connections(state: BaseState, building: Building): { in: Door[]; out: Door[] } {
  const result: { in: Door[]; out: Door[] } = { in: [], out: [] }
  for (const door of doors(building)) {
    const canal = state.canals[tileIndex(door.tile)]
    if (canal?.dir === opposite(door.dir) || canal?.fork?.dir === opposite(door.dir)) result.in.push(door)
    if (canal?.inlets.includes(opposite(door.dir))) result.out.push(door)
  }
  return result
}

/** What a working machine is missing, so the player can see why nothing happens. */
export function missing(state: BaseState, building: Building): 'in' | 'out' | null {
  if (!isActive(state, building)) return null
  const { takes, makes } = RECIPES[building.kind]
  const linked = connections(state, building)
  // Beavers fill the barn too, so it works without a canal.
  if (takes.length > 0 && linked.in.length === 0 && building.kind !== 'barn') return 'in'
  if (makes.length > 0 && linked.out.length === 0) return 'out'
  return null
}
