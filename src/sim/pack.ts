import type { BaseState, Building } from './base'
import { BARRIERS, type BuildingKind } from './catalog'

/** Who is in a pack. Every kind wants something else, so one wall around the barn is not enough. */
export type RaiderKind = 'thief' | 'boar' | 'badger' | 'ram'
interface Traits {
  health: number
  speed: number
  /** How fast it gets through walls and fences. */
  bite: number
  /** What it goes for. */
  wants: readonly BuildingKind[]
  /** First night it joins, and one in how many raiders it is from then on. */
  from: number
  every: number
}
export const TRAITS: Record<RaiderKind, Traits> = {
  thief: { health: 1, speed: 1, bite: 1, wants: ['barn'], from: 1, every: 1 },
  boar: { health: 1.8, speed: 0.75, bite: 2, wants: ['sawmill', 'nursery', 'berries', 'kitchen', 'workshop', 'smithy', 'wheelwright'], from: 3, every: 3 },
  badger: { health: 1.3, speed: 0.95, bite: 3, wants: ['tower', 'catapult'], from: 5, every: 4 },
  // Goes for the walls themselves.
  ram: { health: 1.5, speed: 1.1, bite: 8, wants: [], from: 6, every: 6 },
}

/** Only sound buildings; what is being built or repaired is left alone. */
export const targets = (state: BaseState, kind: RaiderKind): Building[] =>
  state.buildings.filter((b) => b.level > 0 && TRAITS[kind].wants.includes(b.kind) && (kind === 'thief' || !b.site))

const hasBarriers = (state: BaseState): boolean => state.decor.some((d) => d && BARRIERS[d])

/** The kind of the n-th raider. The last one can be the chief, who is always a thief. Outposts have raiders of their own. */
export function kindOf(state: BaseState, n: number, total: number): RaiderKind {
  if (state.place !== 'valley' || n === total - 1) return 'thief'
  const joins = (kind: RaiderKind, offset: number) =>
    state.nights + 1 >= TRAITS[kind].from && n % TRAITS[kind].every === offset && (kind === 'ram' ? hasBarriers(state) : targets(state, kind).length > 0)
  return joins('ram', 3) ? 'ram' : joins('boar', 1) ? 'boar' : joins('badger', 2) ? 'badger' : 'thief'
}
export function packOf(state: BaseState, total: number): Record<RaiderKind, number> {
  const pack = { thief: 0, boar: 0, badger: 0, ram: 0 }
  for (let n = 0; n < total; n++) pack[kindOf(state, n, total)]++
  return pack
}
