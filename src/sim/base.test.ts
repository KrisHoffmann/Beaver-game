import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import { BALANCE } from './balance'
import { hasWater, newBase, raiseDam, type BaseState } from './base'
import { drawCanal, extendPath, removeCanal } from './canals'
import { tileIndex, type Tile } from './map'

const t = (x: number, y: number): Tile => ({ x, y })
const drag = (...points: Tile[]): Tile[] => points.reduce<Tile[]>(extendPath, [])

// Trees (1,5) > sawmill (1,8) > storage (6,6), all within reach of dam level 1.
const toSaw = drag(t(1, 5), t(1, 8))
const toStorage = drag(t(1, 8), t(6, 8), t(6, 6))
const withPlanks = (state: BaseState, plank: number): BaseState => ({ ...state, stock: { ...state.stock, plank } })
const connected = (): BaseState => drawCanal(drawCanal(newBase(0), toSaw), toStorage)

describe('dragging a path', () => {
  it('fills in tiles when the finger moves fast', () => {
    expect(toSaw).toEqual([t(1, 5), t(1, 6), t(1, 7), t(1, 8)])
  })
  it('shortens when moving back', () => {
    expect(extendPath(toSaw, t(1, 6))).toEqual([t(1, 5), t(1, 6)])
  })
  it('stops at rocks and ends at a building', () => {
    expect(drag(t(2, 6), t(2, 7))).toEqual([t(2, 6)])
    expect(extendPath(toSaw, t(1, 10))).toEqual(toSaw)
  })
  it('cannot start on the dam or outside the map', () => {
    expect(extendPath([], t(2, 3))).toEqual([])
    expect(extendPath([], t(-1, 5))).toEqual([])
  })
})

describe('canals', () => {
  it('keeps the direction of a canal that another one joins', () => {
    const base = drawCanal(newBase(0), drag(t(2, 9), t(6, 9)))
    const main = drawCanal(newBase(0), drag(t(2, 8), t(5, 8)))
    const joined = drawCanal(main, drag(t(4, 10), t(4, 8)))
    expect(joined.canals[tileIndex(t(4, 8))]?.dir).toBe(1)
    expect(base.canals[tileIndex(t(5, 9))]?.dir).toBe(1)
  })
  it('does not change the original state, and can be removed', () => {
    const start = newBase(0)
    const drawn = drawCanal(start, toSaw)
    expect(start.canals.every((c) => c === null)).toBe(true)
    expect(removeCanal(drawn, t(1, 6)).canals[tileIndex(t(1, 6))]).toBeNull()
  })
})

describe('production', () => {
  it('turns logs into stored planks', () => {
    const state = advance(connected(), 60_000)
    expect(state.stock.plank).toBeGreaterThan(5)
    expect(state.stock.log).toBe(0)
  })
  it('does not depend on the frame rate', () => {
    let ticked = connected()
    for (let now = 17; now < 30_000; now += 17) ticked = advance(ticked, now)
    expect(advance(ticked, 30_000)).toEqual(advance(connected(), 30_000))
  })
  it('pauses safely when nothing is connected', () => {
    const state = advance(newBase(0), 60_000)
    expect(state.buildings.find((b) => b.kind === 'trees')?.output).toBe(BALANCE.outputBuffer)
    expect(state.stock.plank + state.stock.log).toBe(0)
  })
  it('never exceeds the storage cap', () => {
    const state = advance(withPlanks(connected(), BALANCE.storageCap), 60_000)
    expect(state.stock.plank).toBe(BALANCE.storageCap)
  })
  it('ignores a clock that moves backwards', () => {
    const state = newBase(5000)
    expect(advance(state, 1000)).toBe(state)
  })
})

describe('dam', () => {
  it('spends planks and brings water further', () => {
    const poor = newBase(0)
    expect(raiseDam(poor)).toBe(poor)
    const raised = raiseDam(withPlanks(poor, 10))
    expect(raised).toMatchObject({ damLevel: 2, stock: { plank: 2 } })
    expect(hasWater(poor, t(6, 9))).toBe(false)
    expect(hasWater(raised, t(6, 9))).toBe(true)
  })
  it('wakes the second tree farm, whose logs pay for level 3', () => {
    let state = raiseDam(withPlanks(connected(), 8))
    state = drawCanal(state, drag(t(6, 9), t(6, 8)))
    for (let now = 60_000; now <= 180_000; now += 60_000) state = advance(state, now)
        expect(raiseDam(state).damLevel).toBe(3)
  })
  it('has costs that fit in storage', () => {
    for (const cost of BALANCE.damCosts) {
      expect(Math.max(...Object.values(cost))).toBeLessThanOrEqual(BALANCE.storageCap)
    }
  })
})
