import { BALANCE } from './balance'
import { GOODS, emptyStock, type Amounts, type Animal, type Dish, type Good, type RawGood } from './goods'
import { COLS, DAM_ROW, HUT_TILE, ROWS, buildingAt, tileAt, type BuildingKind, type Dir, type Tile } from './map'

export interface FloatingItem {
  kind: RawGood
  /** 0 = entering the tile, 1 = ready to leave it. */
  progress: number
  /** Side of the tile the item came in from. */
  from: Dir
}

export interface Canal {
  dir: Dir
  /** Sides on which a building was deliberately connected to feed this canal. */
  inlets: Dir[]
  item: FloatingItem | null
}

export interface Building {
  kind: BuildingKind
  tile: Tile
  /** Logs waiting to be sawn. */
  input: number
  /** Finished items waiting for room on a canal. */
  output: number
  /** Goods this machine does not need, floating through to its outgoing canal. */
  passing: RawGood[]
  /** Seconds of work done on the current item. */
  work: number
  /** Next side to try, so several outgoing canals take turns. */
  nextSide: Dir
}

export interface Leak {
  /** Column of the dam. */
  x: number
  /** Seconds of repair work done. */
  repaired: number
}

export interface Kitchen {
  built: boolean
  cooking: Dish | null
  secondsLeft: number
  /** Finished dish on the windowsill, waiting to be picked up. */
  ready: Dish | null
}

export interface BaseState {
  damLevel: number
  stock: Record<Good, number>
  hearts: Record<Animal, number>
  otterMet: boolean
  kitchen: Kitchen
  /** Indexed by `tileIndex`. */
  canals: (Canal | null)[]
  buildings: Building[]
  leaks: Leak[]
  nextLeakIn: number
  hutLevel: number
  /** Repair beaver's position, in tiles. */
  beaver: Tile
  /** State of the random generator, so a replay gives the same leaks. */
  seed: number
  /** Epoch milliseconds up to which this state has been simulated. */
  updatedAt: number
}

export function newBase(now: number, seed = 1): BaseState {
  const tiles = Array.from({ length: COLS * ROWS }, (_, i) => tileAt(i))
  return {
    damLevel: 1,
    stock: emptyStock(),
    hearts: { beaver: 0, otter: 0 },
    otterMet: false,
    kitchen: { built: false, cooking: null, secondsLeft: 0, ready: null },
    canals: tiles.map(() => null),
    buildings: tiles.flatMap((tile) => {
      const kind = buildingAt(tile)
      return kind ? [{ kind, tile, input: 0, output: 0, passing: [], work: 0, nextSide: 0 as Dir }] : []
    }),
    leaks: [],
    nextLeakIn: BALANCE.leakEverySeconds[0],
    hutLevel: 1,
    beaver: { ...HUT_TILE },
    seed,
    updatedAt: now,
  }
}

/** A higher dam pushes water further down the valley; open leaks take some of it back. */
export function hasWater(state: BaseState, tile: Tile): boolean {
  const full = BALANCE.canalReach[state.damLevel - 1] ?? 0
  const reach = Math.max(BALANCE.minReach, full - state.leaks.length * BALANCE.leakRows)
  return tile.y > DAM_ROW && tile.y <= DAM_ROW + reach
}

export const otterHere = (state: BaseState): boolean => state.damLevel >= BALANCE.otterFromDamLevel

/** Whether a building can do its work right now. */
export function isActive(state: BaseState, building: Building): boolean {
  return hasWater(state, building.tile) && (building.kind !== 'otter' || otterHere(state))
}

export function canalSpeed(state: BaseState): number {
  return (
    BALANCE.canalSpeedBase +
    BALANCE.canalSpeedPerLevel * state.damLevel +
    BALANCE.otterSpeedPerHeart * state.hearts.otter
  )
}

export function canPay(state: BaseState, cost: Amounts): boolean {
  return GOODS.every((good) => state.stock[good] >= (cost[good] ?? 0))
}

export function pay(state: BaseState, cost: Amounts): BaseState {
  const stock = { ...state.stock }
  for (const good of GOODS) stock[good] -= cost[good] ?? 0
  return { ...state, stock }
}

/** Cost of the next dam level, or null at the maximum. */
export const damCost = (state: BaseState): Amounts | null => BALANCE.damCosts[state.damLevel - 1] ?? null

/** Cost of the next hut level, or null at the maximum. */
export const hutCost = (state: BaseState): Amounts | null => BALANCE.hutCosts[state.hutLevel - 1] ?? null

/** Returns the same state when the upgrade is not possible. */
export function raiseDam(state: BaseState): BaseState {
  const cost = damCost(state)
  if (!cost || !canPay(state, cost)) return state
  return { ...pay(state, cost), damLevel: state.damLevel + 1 }
}

/** Returns the same state when the upgrade is not possible. */
export function upgradeHut(state: BaseState): BaseState {
  const cost = hutCost(state)
  if (!cost || !canPay(state, cost)) return state
  return { ...pay(state, cost), hutLevel: state.hutLevel + 1 }
}
