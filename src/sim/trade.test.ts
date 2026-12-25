import { describe, expect, it } from 'vitest'
import { BALANCE } from './balance'
import { storageCap, type BaseState } from './base'
import { clearTile, placeBuilding, placeCost, unlocks, limitOf } from './build'
import { BUILDINGS, BUILDING_KINDS } from './catalog'
import { reroute, setFilter, setFork } from './forks'
import { foodPerMinute } from './hunger'
import { tileIndex } from './map'
import { declineOrder, fillOrder, hasMarket } from './market'
import { farmPace, seasonOf } from './season'
import { dig, machinesOnly, play, reload, t, village } from './testkit'

const calm = (s: BaseState): BaseState => ({ ...s, leaks: [], nextLeakIn: 9999, prowl: 9999 })
const S = BALANCE.season

describe('traders', () => {
  it('come from dam level 2, with orders the village can fill', () => {
    expect(hasMarket(village())).toBe(false)
    const state = play(calm(machinesOnly(village({}, [], 2))), 200)
    expect(state.market.orders).toHaveLength(BALANCE.market.orders)
    for (const { wants, gives } of state.market.orders) {
      expect(Object.keys(wants).every((g) => ['log', 'plank', 'stone', 'herb', 'fish'].includes(g))).toBe(true)
      for (const n of Object.values(wants)) expect(n).toBeLessThanOrEqual(storageCap(state))
      expect(Object.values(gives)[0]).toBeGreaterThan(0)
    }
  })
  it('swap goods once, and give a charm every few orders', () => {
    let state: BaseState = { ...village({ log: 100 }, [], 2), market: { done: 0, wait: 0, orders: [1, 2, 3, 4, 5].map((id) => ({ id, wants: { log: 10 }, gives: { iron: 3 } })) } }
    expect(fillOrder({ ...state, stock: { ...state.stock, log: 9 } }, 1).market.done).toBe(0)
    for (const id of [1, 1, 2, 3, 4]) state = fillOrder(state, id)
    expect(state).toMatchObject({ stock: { log: 60, iron: 12 }, shared: { offer: null } })
    expect(fillOrder(state, 5).shared.offer).toHaveLength(3)
  })
  it('can be sent away, and orders survive saving', () => {
    const state = play(calm(machinesOnly(village({}, [], 2))), 200)
    expect(reload(state, state.updatedAt)?.market).toEqual(state.market)
    expect(declineOrder(state, state.market.orders[0]!.id).market.orders).toHaveLength(BALANCE.market.orders - 1)
  })
})

describe('seasons', () => {
  const at = (calendar: number, damLevel = 3) => ({ ...calm(village({}, [], damLevel)), calendar })
  it('follow each other, from dam level 2', () => {
    expect([0, 1, 2, 3].map((n) => seasonOf(at(n * S.seconds)))).toEqual(['spring', 'summer', 'autumn', 'winter'])
    expect(seasonOf(at(3 * S.seconds, 1))).toBe('summer')
    expect(seasonOf(play(at(4 * S.seconds - 5), 10))).toBe('spring')
  })
  it('make farms slow and animals hungry in winter', () => {
    expect(farmPace(at(3 * S.seconds))).toBeLessThan(farmPace(at(2 * S.seconds)))
    expect(foodPerMinute(at(3 * S.seconds))).toBeGreaterThan(foodPerMinute(at(S.seconds)))
  })
})

describe('splitters', () => {
  /** A nursery whose canal goes to the barn, with a branch to a second barn. */
  const split = (): BaseState => {
    const base = calm(machinesOnly(village({}, [['nursery', 12, 14], ['barn', 18, 14], ['barn', 14, 18]], 2)))
    return dig(dig({ ...base, trees: [] }, t(12, 14), t(18, 14)), t(14, 14), t(14, 18))
  }
  const spot = tileIndex(t(14, 14))
  it('appear when a canal is dug out of a running one', () => {
    expect(split().canals[spot]).toMatchObject({ dir: 1, fork: { dir: 2, only: null } })
  })
  it('let goods take turns, and go on when one way is blocked', () => {
    const both = play(split(), 90)
    expect(both.stock.log).toBeGreaterThan(8)
    const cut = clearTile(split(), t(14, 16))
    expect(play(cut, 120).stock.log).toBeGreaterThan(8)
  })
  it('filter one good to the side', () => {
    const logs = play(setFilter(split(), spot, 'log'), 40)
    expect(logs.canals[tileIndex(t(16, 14))]!.item).toBeNull()
    const rest = play(setFilter(split(), spot, 'plank'), 40)
    expect(rest.canals[tileIndex(t(14, 16))]!.item).toBeNull()
    expect(rest.stock.log).toBeGreaterThan(0)
  })
  it('can be taken away, turned into a bend, and saved', () => {
    expect(setFork(split(), spot, null).canals[spot]).toMatchObject({ dir: 1, fork: null })
    expect(reroute(split(), spot).canals[spot]).toMatchObject({ dir: 2, fork: null })
    expect(clearTile(split(), t(14, 15)).canals[spot]!.fork).toBeNull()
    expect(reload(split(), 0)!.canals[spot]).toEqual(split().canals[spot])
    expect(setFork(split(), spot, 3)).toEqual(split())
  })
})

describe('prices', () => {
  it('rise with every next building of a kind', () => {
    const rich = village({ log: 500, stone: 500 }, [], 3)
    const first = placeCost(rich, 'tower')
    expect(first).toEqual(BUILDINGS.tower.costs[0])
    const next = placeCost(placeBuilding(rich, 'tower', t(12, 14)), 'tower')
    expect(next.log).toBeGreaterThan(first.log!)
    // The lodge that was there at the start does not make the next one dearer.
    expect(placeCost(rich, 'lodge')).toEqual(BUILDINGS.lodge.costs[0])
  })
  it('always fit in the barns of that dam level', () => {
    for (let dam = 1; dam <= 9; dam++) {
      const room = BUILDINGS.barn.limit[dam - 1]! * BALANCE.barnSpace[Math.min(7, dam - 1)]!
      for (const kind of BUILDING_KINDS) {
        const base = village({}, [], dam)
        const limit = limitOf(base, kind)
        const almost = { ...base, buildings: [...base.buildings.filter((b) => b.kind !== kind), ...Array.from({ length: limit - 1 > 0 ? limit - 1 : 0 }, () => ({ ...base.buildings[0]!, kind }))] }
        if (limit) for (const n of Object.values(placeCost(almost, kind))) expect(n, `${kind} at dam ${dam}`).toBeLessThanOrEqual(room)
      }
    }
  })
  it('come with something more at every dam level', () => {
    for (let dam = 1; dam < 9; dam++) expect(unlocks(village({}, [], dam)).length).toBeGreaterThan(0)
    expect(unlocks(village({}, [], 2)).find((u) => u.kind === 'hive')).toMatchObject({ fresh: true })
    expect(unlocks(village({}, [], 9))).toEqual([])
  })
})
