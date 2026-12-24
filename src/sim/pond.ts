import { BALANCE } from './balance'

export interface PondState {
  wood: number
  damLevel: number
  /** Epoch milliseconds up to which this state has been simulated. */
  updatedAt: number
}

export function newPond(now: number): PondState {
  return { wood: BALANCE.startWood, damLevel: 1, updatedAt: now }
}

export function woodCap(state: PondState): number {
  return BALANCE.woodCapPerLevel * state.damLevel
}

/** Catch up to `now`. Live ticks and offline progress use this same path. */
export function advance(state: PondState, now: number): PondState {
  // A device clock can move backwards; never take resources away for that.
  if (now <= state.updatedAt) return state
  const seconds = (now - state.updatedAt) / 1000
  const gathered = seconds * BALANCE.woodPerSecond * state.damLevel
  return { ...state, wood: Math.min(woodCap(state), state.wood + gathered), updatedAt: now }
}

/** Wood needed for the next dam level, or null at the maximum. */
export function upgradeCost(state: PondState): number | null {
  if (state.damLevel >= BALANCE.maxDamLevel) return null
  return Math.round(BALANCE.damUpgradeBase * BALANCE.damUpgradeGrowth ** (state.damLevel - 1))
}

/** Returns the same state when the upgrade is not possible. */
export function upgradeDam(state: PondState): PondState {
  const cost = upgradeCost(state)
  if (cost === null || state.wood < cost) return state
  return { ...state, wood: state.wood - cost, damLevel: state.damLevel + 1 }
}
