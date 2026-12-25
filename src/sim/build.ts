import { BALANCE } from './balance'
import { canPay, covers, isFree, makeBuilding, pay, type BaseState, type Building } from './base'
import { growFamily } from './beaver'
import { BUILDINGS, HOMES, type BuildingKind, type DecorKind } from './catalog'
import type { Amounts } from './goods'
import { decorPrice } from './walls'
import { FIRST_BUILD_ROW, sameTile, tileIndex, type Dir, type Tile } from './map'

// Like all actions, these return the same state when the action is not possible.

const footprint = (kind: BuildingKind, at: Tile): Tile[] => {
  const { size } = BUILDINGS[kind]
  return Array.from({ length: size * size }, (_, i) => ({ x: at.x + (i % size), y: at.y + Math.floor(i / size) }))
}

/** Whether a building fits here. When moving one, its own old place counts as free. */
export function fits(state: BaseState, kind: BuildingKind, at: Tile, moving?: Building): boolean {
  const others = moving ? { ...state, buildings: state.buildings.filter((b) => b.id !== moving.id) } : state
  return footprint(kind, at).every((t) => t.y >= FIRST_BUILD_ROW && isFree(others, t))
}

export const countOf = (state: BaseState, kind: BuildingKind): number =>
  state.buildings.filter((b) => b.kind === kind).length
/** Whether this can be built in this place at all. */
export const belongs = (state: BaseState, kind: BuildingKind): boolean => BUILDINGS[kind].only?.includes(state.place) ?? true
export const limitOf = (state: BaseState, kind: BuildingKind): number => !belongs(state, kind) ? 0 : BUILDINGS[kind].limit[state.damLevel - 1] ?? 0

const tripsFor = (level: number): number => BALANCE.tripsBase + level * BALANCE.tripsPerLevel

export function placeBuilding(state: BaseState, kind: BuildingKind, at: Tile, facing: Dir = 0): BaseState {
  const cost = BUILDINGS[kind].costs[0]!
  if (countOf(state, kind) >= limitOf(state, kind) || !canPay(state, cost) || !fits(state, kind, at)) return state
  const building = { ...makeBuilding(state.nextId, kind, at, 0), facing, site: { done: 0, trips: tripsFor(0) } }
  return { ...pay(state, cost), buildings: [...state.buildings, building], nextId: state.nextId + 1 }
}

export const upgradeCost = (building: Building): Amounts | null =>
  building.level > 0 ? (BUILDINGS[building.kind].costs[building.level] ?? null) : null

export function upgradeBuilding(state: BaseState, id: number): BaseState {
  const building = state.buildings.find((b) => b.id === id)
  const cost = building && upgradeCost(building)
  if (!building || !cost || building.site || !canPay(state, cost)) return state
  const site = { done: 0, trips: tripsFor(building.level) }
  return { ...pay(state, cost), buildings: state.buildings.map((b) => (b.id === id ? { ...b, site } : b)) }
}

/** Moving is free, so the player can experiment with the layout. */
export function moveBuilding(state: BaseState, id: number, to: Tile, facing?: Dir): BaseState {
  const building = state.buildings.find((b) => b.id === id)
  if (!building || !fits(state, building.kind, to, building)) return state
  return {
    ...state,
    // Beavers on their way to the old place think again.
    beavers: state.beavers.map((b) => ({ ...b, path: [], task: null, work: 0 })),
    buildings: state.buildings.map((b) => (b.id === id ? { ...b, x: to.x, y: to.y, facing: facing ?? b.facing } : b)),
  }
}

/** A quarter turn, so its front looks the other way. */
export const turnBuilding = (state: BaseState, id: number): BaseState =>
  state.buildings.some((b) => b.id === id) ? { ...state, buildings: state.buildings.map((b) => (b.id === id ? { ...b, facing: ((b.facing + 1) % 4) as Dir } : b)) } : state

export function placeDecor(state: BaseState, kind: DecorKind, tile: Tile): BaseState {
  const cost = decorPrice(state, kind, tile)
  if (!cost || !canPay(state, cost)) return state
  const decor = [...state.decor]
  decor[tileIndex(tile)] = kind
  return { ...pay(state, cost), decor }
}

/** Clear a canal, decoration or tree from a tile. Buildings stay. */
export function clearTile(state: BaseState, tile: Tile): BaseState {
  const index = tileIndex(tile)
  if (state.canals[index]) return { ...state, canals: state.canals.map((c, i) => (i === index ? null : c)) }
  if (state.decor[index]) return { ...state, decor: state.decor.map((d, i) => (i === index ? null : d)) }
  if (!state.trees.some((t) => sameTile(t, tile))) return state
  return { ...state, trees: state.trees.filter((t) => !sameTile(t, tile)) }
}

/** Mark rock for the miners, or take the mark away. */
export function markRock(state: BaseState, tile: Tile, mark: boolean): BaseState {
  const index = tileIndex(tile)
  if (state.rock[index] !== (mark ? 1 : 2)) return state
  return { ...state, rock: state.rock.map((r, i) => (i === index ? (mark ? 2 : 1) : r)) }
}

/** Mutates the draft: the last trip is done, so the building gains its level. */
export function finishSite(draft: BaseState, building: Building): void {
  const repaired = building.site?.repair
  building.site = null
  if (repaired) return
  building.level++
  if (HOMES[building.kind]) growFamily(draft, building)
  // Nobody should end up inside a new building.
  for (const beaver of draft.beavers) {
    if (covers(building, { x: Math.round(beaver.x), y: Math.round(beaver.y) })) {
      beaver.y = building.y + BUILDINGS[building.kind].size
      beaver.path = []
    }
  }
}

/** What it takes to fix a broken building. */
export function repairCost(building: Building): Amounts {
  const paid = Object.values(BUILDINGS[building.kind].costs[building.level - 1] ?? {}).reduce((sum, n) => sum + n, 0)
  const part = Math.ceil(paid * BALANCE.repairShare)
  return { log: part, stone: part }
}
export const broken = (state: BaseState): Building[] => state.buildings.filter((b) => b.site?.owed)

/** Pay for the repair of one building, or of as many as possible. Animals do the work. */
export function repairBuildings(state: BaseState, id: number | null): BaseState {
  let next = state
  for (const { id: one } of broken(state)) {
    const b = next.buildings.find((o) => o.id === one)!
    if ((id !== null && one !== id) || !canPay(next, repairCost(b))) continue
    next = { ...pay(next, repairCost(b)), buildings: next.buildings.map((o) => (o === b ? { ...o, site: { done: 0, trips: b.site!.trips, repair: true } } : o)) }
  }
  return next
}
