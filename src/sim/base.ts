import { BALANCE } from './balance'
import { COLS, DAM_ROW, HUT_TILE, ROWS, buildingAt, tileAt, type BuildingKind, type Dir, type Tile } from './map'

export type ItemKind = 'log' | 'plank'

export interface FloatingItem {
  kind: ItemKind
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

export interface BaseState {
  damLevel: number
  logs: number
  planks: number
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
    logs: 0,
    planks: 0,
    canals: tiles.map(() => null),
    buildings: tiles.flatMap((tile) => {
      const kind = buildingAt(tile)
      return kind ? [{ kind, tile, input: 0, output: 0, work: 0, nextSide: 0 as Dir }] : []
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

export function canalSpeed(state: BaseState): number {
  return BALANCE.canalSpeedBase + BALANCE.canalSpeedPerLevel * state.damLevel
}

/** Cost of the next dam level, or null at the maximum. */
export function damCost(state: BaseState): { planks: number; logs: number } | null {
  return BALANCE.damCosts[state.damLevel - 1] ?? null
}

export function canRaiseDam(state: BaseState): boolean {
  const cost = damCost(state)
  return cost !== null && state.planks >= cost.planks && state.logs >= cost.logs
}

/** Returns the same state when the upgrade is not possible. */
export function raiseDam(state: BaseState): BaseState {
  const cost = damCost(state)
  if (!cost || !canRaiseDam(state)) return state
  return {
    ...state,
    planks: state.planks - cost.planks,
    logs: state.logs - cost.logs,
    damLevel: state.damLevel + 1,
  }
}

/** Planks for the next hut level, or null at the maximum. */
export function hutCost(state: BaseState): number | null {
  return BALANCE.hutCosts[state.hutLevel - 1] ?? null
}

/** Returns the same state when the upgrade is not possible. */
export function upgradeHut(state: BaseState): BaseState {
  const cost = hutCost(state)
  if (cost === null || state.planks < cost) return state
  return { ...state, planks: state.planks - cost, hutLevel: state.hutLevel + 1 }
}
