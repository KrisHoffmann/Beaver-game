import { BALANCE } from './balance'
import { canPay, otterHere, pay, type BaseState } from './base'
import { FAVOURITE, type Animal, type Dish } from './goods'

// Like the other actions, these return the same state when the action is not possible.

export function buildKitchen(state: BaseState): BaseState {
  if (state.kitchen.built || !canPay(state, BALANCE.kitchenCost)) return state
  const paid = pay(state, BALANCE.kitchenCost)
  return { ...paid, kitchen: { ...state.kitchen, built: true } }
}

export function cook(state: BaseState, dish: Dish): BaseState {
  const { kitchen } = state
  const { needs, seconds } = BALANCE.recipes[dish]
  if (!kitchen.built || kitchen.cooking || kitchen.ready || !canPay(state, needs)) return state
  return { ...pay(state, needs), kitchen: { ...kitchen, cooking: dish, secondsLeft: seconds } }
}

export function collectDish(state: BaseState): BaseState {
  const { ready } = state.kitchen
  if (!ready) return state
  const stock = { ...state.stock, [ready]: Math.min(BALANCE.storageCap, state.stock[ready] + 1) }
  return { ...state, stock, kitchen: { ...state.kitchen, ready: null } }
}

/** Give an animal its favourite dish. Every heart makes it help a little better. */
export function feed(state: BaseState, animal: Animal): BaseState {
  const dish = FAVOURITE[animal]
  if (state.hearts[animal] >= BALANCE.maxHearts || state.stock[dish] < 1) return state
  if (animal === 'otter' && !otterHere(state)) return state
  return { ...pay(state, { [dish]: 1 }), hearts: { ...state.hearts, [animal]: state.hearts[animal] + 1 } }
}

/** Mutates the draft. */
export function stepKitchen(draft: BaseState, seconds: number): void {
  const { kitchen } = draft
  if (!kitchen.cooking) return
  kitchen.secondsLeft = Math.max(0, kitchen.secondsLeft - seconds)
  if (kitchen.secondsLeft > 0) return
  kitchen.ready = kitchen.cooking
  kitchen.cooking = null
}
