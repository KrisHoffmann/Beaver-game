import type { Amounts } from './goods'
import type { PlaceId } from './lands'

export type BuildingKind = 'lodge' | 'burrow' | 'stable' | 'den' | 'barn' | 'sawmill' | 'nursery' | 'berries' | 'kitchen' | 'tower' | 'guild' | 'holt' | 'walrus' | 'workshop' | 'smithy' | 'wheelwright' | 'dock' | 'hive' | 'catapult' | 'beacon'
export type DecorKind = 'path' | 'fence' | 'wall' | 'ironwall' | 'crystalwall' | 'gate' | 'irongate' | 'lantern' | 'flowers'

export interface BuildingInfo {
  /** Width and depth in tiles. */
  size: number
  /** Cost per level; the first one is for placing it. */
  costs: Amounts[]
  /** How many you may have, per dam level. */
  limit: number[]
  /** Where it can be built. Everywhere when left out. */
  only?: PlaceId[]
}

export const BUILDINGS: Record<BuildingKind, BuildingInfo> = {
  // Bigger families want to be fed: that is what fish and berries are for.
  lodge: {
    size: 2,
    costs: [{ log: 20, stone: 10 }, { stone: 20, plank: 3 }, { stone: 60, plank: 40, fish: 20 }, { stone: 120, plank: 90, fish: 40, berry: 40 }, { stone: 250, plank: 200, fish: 80, berry: 100 }, { iron: 80, gold: 60, plank: 300, fish: 120, berry: 200 }],
    limit: [2, 4, 8, 9, 10, 12, 13, 14, 16],
  },
  // Homes of other animals. Their families grow just like those of the beavers.
  burrow: { size: 2, costs: [{ stone: 25, log: 15 }, { stone: 30, iron: 5 }, { iron: 20, plank: 15 }, { iron: 30, gold: 10 }, { gold: 25, plank: 40 }, { crystal: 20, gold: 30 }], limit: [1, 3, 5, 6, 7, 8, 8, 9, 10], only: ['cave'] },
  stable: { size: 2, costs: [{ log: 25, herb: 8 }, { plank: 15, herb: 15 }, { plank: 25, iron: 10 }, { plank: 40, gold: 10 }, { gold: 25, herb: 40 }, { crystal: 20, herb: 50 }], limit: [1, 3, 5, 6, 7, 8, 8, 9, 10], only: ['snow'] },
  den: { size: 2, costs: [{ stone: 40, clam: 10 }, { stone: 40, clam: 20 }, { iron: 25, clam: 20 }, { iron: 40, gold: 15 }, { gold: 35, clam: 40 }, { crystal: 25, gold: 40 }], limit: [1, 2, 4, 5, 6, 7, 7, 8, 8], only: ['snow'] },
  barn: { size: 2, costs: [{ log: 20 }, { log: 30, stone: 25 }, { plank: 90, stone: 110 }, { iron: 50, plank: 180, stone: 200 }, { iron: 80, plank: 250, stone: 250 }, { gold: 60, crate: 80, stone: 450 }, { gold: 200, crate: 200, tool: 60, stone: 900 }, { crystal: 250, crate: 400, wheel: 40, stone: 1500 }], limit: [1, 2, 3, 3, 4, 5, 6, 8, 9] },
  sawmill: { size: 2, costs: [{ log: 12 }, { log: 20, stone: 20 }, { plank: 80, stone: 90 }, { iron: 60, plank: 150, stone: 150 }, { gold: 100, iron: 150, plank: 400 }], limit: [1, 2, 3, 4, 4, 5, 6, 7, 8] },
  nursery: { size: 1, costs: [{ log: 6 }, { plank: 12, stone: 10 }, { plank: 50, stone: 40 }, { iron: 25, plank: 80 }, { gold: 40, plank: 200 }], limit: [2, 4, 6, 8, 9, 10, 12, 14, 16], only: ['valley'] },
  berries: { size: 1, costs: [{ log: 5, plank: 2 }, { plank: 12, stone: 10 }, { plank: 50, stone: 40 }, { iron: 25, plank: 80 }, { gold: 40, plank: 200 }], limit: [0, 2, 4, 5, 6, 6, 7, 8, 8], only: ['valley'] },
  kitchen: { size: 2, costs: [{ plank: 12, stone: 12 }, { plank: 40, stone: 40 }, { plank: 120, stone: 120 }], limit: [0, 1, 1, 1, 1, 1, 1, 1, 1], only: ['valley'] },
  tower: { size: 1, costs: [{ log: 10, stone: 10 }, { plank: 25, stone: 35 }, { plank: 80, stone: 110 }, { iron: 60, crystal: 12, stone: 160 }, { iron: 120, gold: 60, stone: 200 }, { gold: 200, crystal: 120, stone: 500 }], limit: [2, 4, 5, 6, 7, 8, 10, 11, 13] },
  // New ways to defend the valley, one every other dam level.
  hive: { size: 1, costs: [{ plank: 30, berry: 30, herb: 15 }, { plank: 80, berry: 60, iron: 20 }, { berry: 120, iron: 60, gold: 30 }], limit: [0, 0, 1, 2, 2, 3, 3, 4, 5], only: ['valley'] },
  catapult: { size: 2, costs: [{ crate: 30, iron: 80, stone: 200 }, { crate: 100, tool: 40, gold: 80 }, { tool: 150, gold: 200, crystal: 100 }], limit: [0, 0, 0, 0, 1, 2, 2, 3, 4], only: ['valley'] },
  beacon: { size: 1, costs: [{ stone: 400, gold: 150, crystal: 60 }, { wheel: 30, gold: 300, crystal: 200 }], limit: [0, 0, 0, 0, 0, 0, 1, 2, 3], only: ['valley'] },
  guild: { size: 2, costs: [{ plank: 25, stone: 35 }, { iron: 20, plank: 40 }, { gold: 25, iron: 40, plank: 60 }], limit: [0, 1, 1, 1, 1, 1, 1, 1, 1], only: ['valley'] },
  // Production lines for the later levels. The smithy and the wheelwright need two different goods at once.
  workshop: { size: 2, costs: [{ plank: 60, stone: 60 }, { iron: 40, plank: 150, stone: 100 }, { iron: 100, gold: 40, plank: 300 }], limit: [0, 0, 0, 1, 2, 3, 4, 5, 6], only: ['valley'] },
  dock: { size: 1, costs: [{ plank: 40, stone: 20 }, { iron: 30, crate: 10 }, { gold: 30, crate: 40 }], limit: [0, 0, 0, 1, 3, 5, 7, 9, 12], only: ['valley'] },
  smithy: { size: 2, costs: [{ crate: 20, iron: 60, stone: 150 }, { crate: 60, iron: 150, gold: 60 }, { crate: 150, gold: 150, crystal: 40 }], limit: [0, 0, 0, 0, 1, 2, 3, 4, 5], only: ['valley'] },
  wheelwright: { size: 2, costs: [{ crate: 80, tool: 40, stone: 300 }, { crate: 200, tool: 120, gold: 150 }, { tool: 300, gold: 300, crystal: 150 }], limit: [0, 0, 0, 0, 0, 1, 2, 3, 4], only: ['valley'] },
  // Olive's home stands there from the start.
  holt: { size: 1, costs: [{}], limit: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
  walrus: { size: 1, costs: [{}], limit: [0, 0, 0, 0, 0, 0, 0, 0, 0] },
}

export const DECOR: Record<DecorKind, Amounts> = {
  path: { stone: 1 },
  fence: { log: 1 },
  wall: { stone: 3 },
  ironwall: { stone: 3, iron: 2 },
  crystalwall: { stone: 3, iron: 2, crystal: 2 },
  gate: { plank: 2, stone: 2 },
  irongate: { plank: 2, stone: 2, iron: 3 },
  lantern: { plank: 2, stone: 2 },
  flowers: { log: 1 },
}
/** How many bites it takes to break through. Beavers walk through gates, foxes do not. */
export const BARRIERS: Partial<Record<DecorKind, number>> = { fence: 6, gate: 14, wall: 24, irongate: 50, ironwall: 60, crystalwall: 150 }
/** Beavers cannot walk through these either. */
export const SOLID: readonly DecorKind[] = ['fence', 'wall', 'ironwall', 'crystalwall']
/** What a wall can be upgraded to. */
export const STRONGER: Partial<Record<DecorKind, DecorKind>> = { fence: 'wall', wall: 'ironwall', ironwall: 'crystalwall', gate: 'irongate' }
export const DECOR_KINDS = Object.keys(DECOR) as DecorKind[]
export const BUILDING_KINDS = Object.keys(BUILDINGS) as BuildingKind[]

/** Who lives in a lodge, per level. Tier 2 and 3 wear better gear and work harder. */
export interface Resident {
  grown: boolean
  tier: 1 | 2 | 3
}
const adult = (tier: Resident['tier']): Resident => ({ grown: true, tier })
const baby: Resident = { grown: false, tier: 1 }
export const FAMILY: readonly (readonly Resident[])[] = [
  [adult(1)],
  [adult(1), baby],
  [adult(2), baby],
  [adult(2), adult(1), baby],
  [adult(3), adult(2), adult(1), baby],
  [adult(3), adult(3), adult(2), adult(1), baby],
]

export type Species = 'beaver' | 'mole' | 'yak' | 'bear'
/** Which animals live in which building. */
export const HOMES: Partial<Record<BuildingKind, Species>> = { lodge: 'beaver', burrow: 'mole', stable: 'yak', den: 'bear' }
