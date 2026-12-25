import { newBase, type BaseState } from './base'
import { makeBuilding } from './base'
import type { BuildingKind } from './catalog'
import { completePath, drawCanal, extendPath } from './canals'
import { emptyStock, type Amounts } from './goods'
import type { Tile } from './map'
import { advance } from './advance'
import { newRealm, put } from './realm'
import { decodeSave, encodeSave } from './save'

/** Helpers for tests. */
export const t = (x: number, y: number): Tile => ({ x, y })

/** A new village with chosen goods, and finished buildings added to it. */
export function village(stock: Amounts = {}, extra: [BuildingKind, number, number, number?][] = [], damLevel = 1): BaseState {
  const base = newBase(0)
  const added = extra.map(([kind, x, y, level], i) => makeBuilding(100 + i, kind, { x, y }, level ?? 1))
  return { ...base, damLevel, stock: { ...emptyStock(), ...stock }, buildings: [...base.buildings, ...added], nextId: 300 }
}
/** Without beavers, only the machines change the stock. */
export const machinesOnly = (state: BaseState): BaseState => ({ ...state, beavers: [] })

export const dig = (state: BaseState, ...points: Tile[]): BaseState =>
  drawCanal(state, completePath(state, points.reduce<Tile[]>((path, p) => extendPath(state, path, p), [])))

/** Save a village and load it again. */
export const reload = (state: BaseState, now: number): BaseState | undefined => decodeSave(encodeSave(put(newRealm(0), state)), now)?.places.valley

/** Play on for a number of seconds, in live-sized pieces. */
export function play(state: BaseState, seconds: number): BaseState {
  const end = state.updatedAt + seconds * 1000
  let now = state
  while (now.updatedAt < end) now = advance(now, Math.min(end, now.updatedAt + 60_000))
  return now
}
