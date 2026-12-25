import { BALANCE } from './balance'
import { canPay, otterHere, pay, type BaseState } from './base'
import { bonus } from './village'
import { FAVOURITE, type Dish, type Friend } from './goods'

// Like the other actions, these return the same state when the action is not possible.

export const hasKitchen = (state: BaseState): boolean => state.buildings.some((b) => b.kind === 'kitchen' && b.level > 0)

export function cook(state: BaseState, dish: Dish): BaseState {
  const { kitchen } = state
  const { needs, seconds } = BALANCE.recipes[dish]
  if (!hasKitchen(state) || kitchen.cooking || kitchen.ready || !canPay(state, needs)) return state
  return { ...pay(state, needs), kitchen: { cooking: dish, secondsLeft: seconds, ready: null } }
}

export function collectDish(state: BaseState): BaseState {
  const { ready } = state.kitchen
  if (!ready) return state
  const stock = { ...state.stock, [ready]: state.stock[ready] + 1 }
  return { ...state, stock, kitchen: { ...state.kitchen, ready: null } }
}

/** Share a favourite dish. Every heart makes them help a little better. */
export function feed(state: BaseState, friend: Friend): BaseState {
  const dish = FAVOURITE[friend]
  if (state.hearts[friend] >= BALANCE.maxHearts || state.stock[dish] < 1) return state
  if (friend === 'otter' && !otterHere(state)) return state
  return { ...pay(state, { [dish]: 1 }), hearts: { ...state.hearts, [friend]: state.hearts[friend] + 1 } }
}

/** Mutates the draft. A better kitchen cooks faster. */
export function stepKitchen(draft: BaseState, seconds: number): void {
  const { kitchen } = draft
  if (!kitchen.cooking) return
  const level = draft.buildings.find((b) => b.kind === 'kitchen')?.level ?? 1
  kitchen.secondsLeft = Math.max(0, kitchen.secondsLeft - seconds * (1 + bonus(draft, 'cook')) * (1 + BALANCE.machineSpeedPerLevel * (level - 1)))
  if (kitchen.secondsLeft > 0) return
  kitchen.ready = kitchen.cooking
  kitchen.cooking = null
}
