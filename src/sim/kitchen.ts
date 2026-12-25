import { BALANCE } from './balance'
import { canPay, otterHere, pay, type BaseState } from './base'
import { bonus } from './village'
import { FAVOURITE, type Amounts, type Dish, type Friend, type Good } from './goods'

// Like the other actions, these return the same state when the action is not possible.

export const hasKitchen = (state: BaseState): boolean => state.buildings.some((b) => b.kind === 'kitchen' && b.level > 0)

export function cook(state: BaseState, dish: Dish): BaseState {
  const { kitchen } = state
  const { needs, seconds } = BALANCE.recipes[dish]
  if (!hasKitchen(state) || kitchen.cooking || kitchen.ready || !canPay(state, needs)) return state
  return { ...pay(state, needs), kitchen: { ...kitchen, cooking: dish, secondsLeft: seconds, ready: null } }
}

/** Keep cooking the same dish, or stop doing so. */
export function keepCooking(state: BaseState, dish: Dish): BaseState {
  if (!hasKitchen(state)) return state
  return { ...state, kitchen: { ...state.kitchen, again: state.kitchen.again === dish ? null : dish } }
}

export function collectDish(state: BaseState): BaseState {
  const { ready } = state.kitchen
  if (!ready) return state
  const stock = { ...state.stock, [ready]: state.stock[ready] + 1 }
  return { ...state, stock, kitchen: { ...state.kitchen, ready: null } }
}

/** Dishes for the next heart; every heart asks for more. */
export const heartCost = (state: BaseState, friend: Friend): Amounts => ({ [FAVOURITE[friend]]: BALANCE.heartCosts[state.hearts[friend]] ?? 0 })

/** Share a favourite dish. Every heart makes them help a little better. */
export function feed(state: BaseState, friend: Friend): BaseState {
  if (state.hearts[friend] >= BALANCE.maxHearts || !canPay(state, heartCost(state, friend))) return state
  if (friend === 'otter' && !otterHere(state)) return state
  return { ...pay(state, heartCost(state, friend)), hearts: { ...state.hearts, [friend]: state.hearts[friend] + 1 } }
}

/** Mutates the draft. A better kitchen cooks faster. */
export function stepKitchen(draft: BaseState, seconds: number): void {
  const { kitchen } = draft
  const { again } = kitchen
  if (again && kitchen.ready) {
    draft.stock[kitchen.ready]++
    kitchen.ready = null
  }
  if (!kitchen.cooking) {
    const { needs, seconds: takes } = BALANCE.recipes[again ?? 'pie']
    if (!again || !hasKitchen(draft) || !canPay(draft, needs)) return
    for (const [good, n] of Object.entries(needs) as [Good, number][]) draft.stock[good] -= n
    kitchen.cooking = again
    kitchen.secondsLeft = takes
  }
  const level = draft.buildings.find((b) => b.kind === 'kitchen')?.level ?? 1
  kitchen.secondsLeft = Math.max(0, kitchen.secondsLeft - seconds * (1 + bonus(draft, 'cook')) * (1 + BALANCE.machineSpeedPerLevel * (level - 1)))
  if (kitchen.secondsLeft > 0) return
  kitchen.ready = kitchen.cooking
  kitchen.cooking = null
}
