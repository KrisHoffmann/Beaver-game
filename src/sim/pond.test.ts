import { describe, expect, it } from 'vitest'
import { BALANCE } from './balance'
import { advance, newPond, upgradeCost, upgradeDam, woodCap } from './pond'

describe('advance', () => {
  it('gives the same result in one jump as in many small ticks', () => {
    const start = newPond(0)
    let ticked = start
    for (let t = 1000; t <= 60_000; t += 1000) ticked = advance(ticked, t)
    expect(ticked.wood).toBeCloseTo(advance(start, 60_000).wood)
  })

  it('stops at the storage cap after a long absence', () => {
    const state = advance(newPond(0), 7 * 24 * 3600 * 1000)
    expect(state.wood).toBe(woodCap(state))
  })

  it('ignores a clock that moves backwards', () => {
    const state = newPond(5000)
    expect(advance(state, 1000)).toBe(state)
  })
})

describe('upgradeDam', () => {
  it('spends wood and raises the level', () => {
    const next = upgradeDam({ ...newPond(0), wood: BALANCE.damUpgradeBase + 5 })
    expect(next).toMatchObject({ wood: 5, damLevel: 2 })
  })

  it('does nothing without enough wood', () => {
    const state = { ...newPond(0), wood: 0 }
    expect(upgradeDam(state)).toBe(state)
  })

  it('keeps every level affordable within its own storage cap', () => {
    for (let damLevel = 1; damLevel < BALANCE.maxDamLevel; damLevel++) {
      const state = { ...newPond(0), damLevel }
      expect(upgradeCost(state)).toBeLessThanOrEqual(woodCap(state))
    }
  })

  it('stops at the maximum level', () => {
    const state = { ...newPond(0), wood: 1e9, damLevel: BALANCE.maxDamLevel }
    expect(upgradeDam(state)).toBe(state)
  })
})
