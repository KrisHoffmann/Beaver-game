import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import { BALANCE } from './balance'
import { canalSpeed, newBase, type BaseState } from './base'
import { completePath, drawCanal, extendPath } from './canals'
import { emptyStock, type Amounts } from './goods'
import { buildKitchen, collectDish, cook, feed } from './kitchen'
import type { Tile } from './map'
import { decodeSave } from './save'

const t = (x: number, y: number): Tile => ({ x, y })
const dig = (state: BaseState, ...points: Tile[]) =>
  drawCanal(state, completePath(state, points.reduce<Tile[]>(extendPath, [])))
const village = (stock: Amounts = {}): BaseState => ({
  ...newBase(0),
  damLevel: 2,
  stock: { ...emptyStock(), ...stock },
})

describe('new resources', () => {
  it('lets the otter fish only after moving in', () => {
    const early = dig(newBase(0), t(7, 4), t(7, 6), t(6, 6))
    expect(advance(early, 30_000).stock.fish).toBe(0)
    expect(advance({ ...early, damLevel: 2 }, 30_000).stock.fish).toBeGreaterThan(3)
  })
  it('lets planks, berries and logs share one canal', () => {
    let state = dig(village(), t(1, 5), t(1, 8))
    state = dig(state, t(1, 8), t(6, 8), t(6, 6))
    state = dig(state, t(1, 10), t(1, 9), t(4, 9), t(4, 8))
    state = dig(state, t(6, 9), t(6, 8))
    const { stock } = advance(state, 45_000)
    expect(Math.min(stock.plank, stock.berry, stock.log)).toBeGreaterThan(2)
  })
  it('lets other goods float through a sawmill', () => {
    // Berries go into the sawmill from below and leave with the planks.
    let state = dig(village(), t(1, 10), t(1, 8))
    state = dig(state, t(1, 8), t(6, 8), t(6, 6))
    expect(advance(state, 40_000).stock.berry).toBeGreaterThan(3)
  })
  it('does not let a full shelf block the other goods', () => {
    let state = dig(village({ plank: BALANCE.storageCap }), t(1, 5), t(1, 8))
    state = dig(state, t(1, 8), t(6, 8), t(6, 6))
    state = dig(state, t(1, 10), t(1, 9), t(4, 9), t(4, 8))
    expect(advance(state, 45_000).stock).toMatchObject({ plank: BALANCE.storageCap, berry: expect.any(Number) })
    expect(advance(state, 45_000).stock.berry).toBeGreaterThan(2)
  })
})

describe('kitchen', () => {
  it('cooks a pie from storage', () => {
    const open = buildKitchen(village({ plank: 10, fish: 3, berry: 4 }))
    expect(open).toMatchObject({ kitchen: { built: true }, stock: { plank: 0 } })
    const busy = cook(open, 'pie')
    expect(busy.stock).toMatchObject({ fish: 0, berry: 1 })
    expect(cook(busy, 'jam')).toBe(busy)
    const done = advance(busy, 12_100)
    expect(done.kitchen).toMatchObject({ cooking: null, ready: 'pie' })
    expect(collectDish(done)).toMatchObject({ kitchen: { ready: null }, stock: { pie: 1 } })
  })
  it('needs to be built and stocked first', () => {
    const closed = village({ fish: 9, berry: 9 })
    expect(buildKitchen(closed)).toBe(closed)
    expect(cook(closed, 'pie')).toBe(closed)
    const empty = buildKitchen(village({ plank: 10 }))
    expect(cook(empty, 'jam')).toBe(empty)
    expect(collectDish(empty)).toBe(empty)
  })
})

describe('friendship', () => {
  it('turns a favourite dish into a heart that speeds up the canals', () => {
    const before = village({ pie: 1 })
    const after = feed(before, 'otter')
    expect(after).toMatchObject({ hearts: { otter: 1 }, stock: { pie: 0 } })
    expect(canalSpeed(after)).toBeGreaterThan(canalSpeed(before))
    expect(feed(after, 'otter')).toBe(after)
  })
  it('makes a loved beaver repair faster', () => {
    const leaking = { ...village(), leaks: [{ x: 3, repaired: 0 }] }
    const loved = { ...leaking, hearts: { beaver: 5, otter: 0 } }
    expect(advance(loved, 5000).leaks).toHaveLength(0)
    expect(advance(leaking, 5000).leaks).toHaveLength(1)
  })
  it('stops at the maximum and needs the animal to be there', () => {
    const full = { ...village({ jam: 1 }), hearts: { beaver: BALANCE.maxHearts, otter: 0 } }
    expect(feed(full, 'beaver')).toBe(full)
    const early = { ...village({ pie: 1 }), damLevel: 1 }
    expect(feed(early, 'otter')).toBe(early)
  })
})

describe('older saves', () => {
  it('keeps progress from version 1', () => {
    const old = { damLevel: 2, hutLevel: 2, logs: 7, planks: 31, canals: newBase(0).canals, updatedAt: 0 }
    expect(decodeSave(JSON.stringify({ version: 1, state: old }), 0)).toMatchObject({
      damLevel: 2,
      hutLevel: 2,
      stock: { log: 7, plank: 31, fish: 0 },
      kitchen: { built: false },
    })
  })
})
