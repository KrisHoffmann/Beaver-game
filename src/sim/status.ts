import { hasWater, type BaseState, type Building, type ItemKind } from './base'
import { DIRS, canDig, neighbour, opposite, tileIndex, type Dir } from './map'

export interface Recipe {
  takes: ItemKind[]
  makes: ItemKind[]
}

export const RECIPES: Record<Building['kind'], Recipe> = {
  trees: { takes: [], makes: ['log'] },
  sawmill: { takes: ['log'], makes: ['plank'] },
  storage: { takes: ['log', 'plank'], makes: [] },
  hut: { takes: [], makes: [] },
}

/** Sides of a building where canals bring things in or carry things out. */
export function connections(state: BaseState, building: Building): { in: Dir[]; out: Dir[] } {
  const result: { in: Dir[]; out: Dir[] } = { in: [], out: [] }
  for (const dir of DIRS) {
    const tile = neighbour(building.tile, dir)
    const canal = canDig(tile) ? state.canals[tileIndex(tile)] : null
    if (canal?.dir === opposite(dir)) result.in.push(dir)
    if (canal?.inlets.includes(opposite(dir))) result.out.push(dir)
  }
  return result
}

/** What a watered building is missing, so the player can see why nothing happens. */
export function missing(state: BaseState, building: Building): 'in' | 'out' | null {
  if (!hasWater(state, building.tile)) return null
  const { takes, makes } = RECIPES[building.kind]
  const linked = connections(state, building)
  if (takes.length > 0 && linked.in.length === 0) return 'in'
  if (makes.length > 0 && linked.out.length === 0) return 'out'
  return null
}
