import type { Amounts } from './goods'

export type BuildingKind = 'lodge' | 'barn' | 'sawmill' | 'nursery' | 'berries' | 'kitchen' | 'tower' | 'holt'
export type DecorKind = 'path' | 'fence' | 'wall' | 'gate' | 'lantern' | 'flowers'

export interface BuildingInfo {
  /** Width and depth in tiles. */
  size: number
  /** Cost per level; the first one is for placing it. */
  costs: Amounts[]
  /** How many you may have, per dam level. */
  limit: [number, number, number]
}

export const BUILDINGS: Record<BuildingKind, BuildingInfo> = {
  lodge: {
    size: 2,
    costs: [{ log: 20, stone: 10 }, { stone: 20, plank: 3 }, { stone: 30, plank: 15 }, { stone: 45, plank: 30 }, { stone: 80, plank: 60 }],
    limit: [1, 2, 4],
  },
  barn: { size: 2, costs: [{ log: 20 }, { log: 30, stone: 25 }, { plank: 50, stone: 60 }], limit: [1, 1, 2] },
  sawmill: { size: 2, costs: [{ log: 12 }, { log: 20, stone: 20 }, { plank: 30, stone: 40 }], limit: [1, 2, 3] },
  nursery: { size: 1, costs: [{ log: 6 }, { plank: 8, stone: 6 }, { plank: 20, stone: 16 }], limit: [2, 4, 6] },
  berries: { size: 1, costs: [{ log: 5, plank: 2 }, { plank: 8, stone: 6 }, { plank: 20, stone: 16 }], limit: [0, 2, 4] },
  kitchen: { size: 2, costs: [{ plank: 12, stone: 12 }, { plank: 25, stone: 25 }, { plank: 50, stone: 50 }], limit: [0, 1, 1] },
  tower: { size: 1, costs: [{ log: 10, stone: 10 }, { plank: 15, stone: 20 }, { plank: 35, stone: 45 }], limit: [1, 3, 5] },
  // Olive's home stands there from the start.
  holt: { size: 1, costs: [{}], limit: [0, 0, 0] },
}

export const DECOR: Record<DecorKind, Amounts> = {
  path: { stone: 1 },
  fence: { log: 1 },
  wall: { stone: 3 },
  gate: { plank: 2, stone: 2 },
  lantern: { plank: 2, stone: 2 },
  flowers: { log: 1 },
}
/** How many bites it takes to break through. Beavers walk through gates, foxes do not. */
export const BARRIERS: Partial<Record<DecorKind, number>> = { fence: 6, gate: 14, wall: 24 }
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
  [adult(3), adult(2), adult(1)],
]
