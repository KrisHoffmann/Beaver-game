import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import { hasWater, hutCost, newBase, upgradeHut, type BaseState } from './base'
import { completePath, drawCanal, extendPath } from './canals'
import { emptyStock } from './goods'
import { DAM_ROW, HUT_TILE, tileIndex, type Tile } from './map'
import { decodeSave, encodeSave } from './save'
import { connections, missing } from './status'

const t = (x: number, y: number): Tile => ({ x, y })
const drag = (...points: Tile[]): Tile[] => points.reduce<Tile[]>(extendPath, [])
const dig = (state: BaseState, ...points: Tile[]) => drawCanal(state, completePath(state, drag(...points)))
const working = () => dig(dig(newBase(0), t(1, 5), t(1, 8)), t(1, 8), t(6, 8), t(6, 6))

describe('leaks and the repair beaver', () => {
  const leaking = (): BaseState => ({ ...newBase(0), damLevel: 2, leaks: [{ x: 6, repaired: 0 }] })

  it('stays calm at dam level 1 and leaks later on', () => {
    expect(advance(newBase(0), 100_000).seed).toBe(newBase(0).seed)
    expect(advance({ ...newBase(0), damLevel: 2 }, 50_100).leaks).toHaveLength(1)
  })
  it('loses reach while leaking, but never the first canals', () => {
    expect(hasWater(leaking(), t(0, DAM_ROW + 7))).toBe(false)
    const worst = { ...leaking(), leaks: [0, 1, 2].map((x) => ({ x, repaired: 0 })) }
    expect(hasWater(worst, t(0, DAM_ROW + 5))).toBe(true)
  })
  it('walks to the leak, plugs it and goes home', () => {
    expect(advance(leaking(), 2000).beaver.x).toBeGreaterThan(HUT_TILE.x)
    const done = advance(leaking(), 15_000)
    expect(done.leaks).toEqual([])
    expect(done.beaver).toEqual(HUT_TILE)
  })
  it('works faster after a hut upgrade', () => {
    const upgraded = upgradeHut({ ...leaking(), stock: { ...emptyStock(), plank: 12 } })
    expect(upgraded).toMatchObject({ hutLevel: 2, stock: { plank: 0 } })
    expect(advance(upgraded, 7000).leaks).toHaveLength(0)
    expect(advance(leaking(), 7000).leaks).toHaveLength(1)
    expect(upgradeHut(leaking()).hutLevel).toBe(1)
    expect(hutCost({ ...leaking(), hutLevel: 3 })).toBeNull()
  })
})

describe('forgiving canals', () => {
  it('flips canals drawn backwards', () => {
    expect(dig(newBase(0), t(1, 8), t(1, 5))).toEqual(dig(newBase(0), t(1, 5), t(1, 8)))
    expect(dig(newBase(0), t(6, 6), t(6, 8), t(1, 8))).toEqual(dig(newBase(0), t(1, 8), t(6, 8), t(6, 6)))
  })
  it('connects drags that start and end just beside a machine', () => {
    expect(dig(newBase(0), t(1, 6), t(1, 7))).toEqual(dig(newBase(0), t(1, 5), t(1, 8)))
  })
  it('does not let canals run into the hut', () => {
    expect(drag(t(2, 4), t(3, 4))).toEqual([t(2, 4)])
  })
  it('reports connections and what is missing', () => {
    const [saw] = newBase(0).buildings.filter((b) => b.kind === 'sawmill')
    expect(missing(newBase(0), saw!)).toBe('in')
    expect(missing(dig(newBase(0), t(1, 5), t(1, 8)), saw!)).toBe('out')
    expect(missing(working(), saw!)).toBeNull()
    expect(connections(working(), saw!)).toEqual({ in: [0], out: [1] })
  })
})

describe('saving', () => {
  it('restores exactly what was saved', () => {
    const state = advance({ ...working(), damLevel: 2 }, 55_000)
    expect(decodeSave(encodeSave(state), 55_000)).toEqual(state)
  })
  it('rejects broken saves and repairs impossible values', () => {
    for (const bad of ['', '{', 'null', '{"version":99,"state":{}}', '{"version":1,"state":{}}']) {
      expect(decodeSave(bad, 0)).toBeNull()
    }
    const odd = { ...newBase(0), stock: { ...emptyStock(), plank: -5 }, damLevel: 40, updatedAt: 9e15 }
    expect(decodeSave(encodeSave(odd), 1000)).toMatchObject({ stock: { plank: 0 }, damLevel: 3, updatedAt: 1000 })
  })
})

describe('being away', () => {
  it('earns about the same as playing live', () => {
    // Two and a half minutes, before storage fills up.
    const start = working()
    let live = start
    for (let now = 30_000; now <= 150_000; now += 30_000) live = advance(live, now)
    const away = advance(start, 150_000)
    expect(live.stock.plank).toBeLessThan(60)
    expect(Math.abs(away.stock.plank - live.stock.plank)).toBeLessThanOrEqual(2)
    expect(away.updatedAt).toBe(150_000)
  })
  it('fills storage at most, and earns nothing without canals', () => {
    const day = 24 * 3600 * 1000
    expect(advance(working(), day).stock.plank).toBe(60)
    expect(advance(newBase(0), day)).toMatchObject({ stock: { plank: 0, log: 0 } })
    expect(advance(working(), day).canals[tileIndex(t(1, 6))]).not.toBeNull()
  })
})
