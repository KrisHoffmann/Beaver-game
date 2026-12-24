import { BALANCE } from './balance'
import { COLS, DAM_ROW, ROWS, buildingAt, tileAt, type BuildingKind, type Dir, type Tile } from './map'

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

export interface BaseState {
  damLevel: number
  logs: number
  planks: number
  /** Indexed by `tileIndex`. */
  canals: (Canal | null)[]
  buildings: Building[]
  /** Epoch milliseconds up to which this state has been simulated. */
  updatedAt: number
}

export function newBase(now: number): BaseState {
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
    updatedAt: now,
  }
}

/** A higher dam pushes water further down the valley. */
export function hasWater(state: BaseState, tile: Tile): boolean {
  const reach = BALANCE.canalReach[state.damLevel - 1] ?? 0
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
