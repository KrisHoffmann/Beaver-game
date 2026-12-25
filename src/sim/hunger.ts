import { BALANCE } from './balance'
import type { BaseState } from './base'
import type { Beaver } from './beaver'
import { appetite } from './season'
import type { Good } from './goods'

const H = BALANCE.hunger
export const FOOD: readonly Good[] = ['berry', 'fish', 'clam']

/** Small villages live off the land. A big one in the valley needs farms and fishers. */
export const mustEat = (state: Pick<BaseState, 'place' | 'damLevel'>): boolean => state.place === 'valley' && state.damLevel >= H.fromDamLevel
export const isHungry = (b: Beaver): boolean => b.grown && b.food <= 0
/** Nobody ever starves; hungry animals are just slow. */
export const energy = (b: Beaver): number => (isHungry(b) ? H.slow : 1)
export const foodPerMinute = (state: BaseState): number =>
  mustEat(state) ? (state.beavers.filter((b) => b.grown).length * 60) / (H.seconds * H.perMeal) * appetite(state) : 0

/** Animals take a bite from the barn when they get peckish. Mutates the draft. */
export function stepHunger(draft: BaseState, seconds: number): void {
  if (!mustEat(draft)) return
  for (const b of draft.beavers) {
    if (!b.grown) continue
    b.food = Math.max(0, b.food - (seconds / H.seconds) * appetite(draft))
    if (b.food > 1 - H.perMeal) continue
    const meal = FOOD.reduce((best, g) => (draft.stock[g] > draft.stock[best] ? g : best))
    if (draft.stock[meal] < 1) continue
    draft.stock[meal]--
    b.food += H.perMeal
  }
}
