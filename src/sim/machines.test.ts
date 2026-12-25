import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import { BALANCE } from './balance'
import { canPay, canalSpeed, hasWater, newBase, raiseDam, storageCap } from './base'
import { clearTile } from './build'
import { extendPath } from './canals'
import { BUILDINGS } from './catalog'
import { collectDish, cook, feed } from './kitchen'
import { LANDS } from './lands'
import { tileIndex } from './map'
import { MAX_STOCK, decodeSave } from './save'
import { connections, missing } from './status'
import { dig, machinesOnly, play, reload, t, village } from './testkit'

// Nursery (17,16) > sawmill (17,18) > barn (21,14)
const chain = () => {
  const base = machinesOnly(village({}, [['nursery', 17, 16], ['sawmill', 17, 18]]))
  return dig(dig(base, t(17, 16), t(17, 18)), t(18, 19), t(22, 19), t(22, 15))
}

describe('canals', () => {
  it('fill in tiles when the finger moves fast, and shorten when moving back', () => {
    const base = newBase(0)
    const path = extendPath(base, extendPath(base, [], t(17, 14)), t(17, 18))
    expect(path).toHaveLength(5)
    expect(extendPath(base, path, t(17, 15))).toHaveLength(2)
  })
  it('stop at rocks and trees, and cannot start on the pond', () => {
    const base = newBase(0)
    expect(extendPath(base, [t(13, 14)], LANDS.valley.deposits[0]!)).toHaveLength(1)
    expect(extendPath(base, [], LANDS.valley.plants[0]!)).toEqual([])
    expect(extendPath(base, [], t(20, 3))).toEqual([])
  })
  it('can be drawn backwards or just beside a machine', () => {
    const base = machinesOnly(village({}, [['nursery', 17, 16], ['sawmill', 17, 19]]))
    const good = dig(base, t(17, 16), t(17, 19))
    expect(good.canals[tileIndex(t(17, 17))]).toMatchObject({ dir: 2, inlets: [0] })
    expect(dig(base, t(17, 19), t(17, 16))).toEqual(good)
    expect(dig(base, t(17, 17), t(17, 18))).toEqual(good)
  })
  it('keep the direction of a canal that another one joins', () => {
    const joined = dig(dig(newBase(0), t(14, 22), t(20, 22)), t(17, 25), t(17, 22))
    expect(joined.canals[tileIndex(t(17, 22))]?.dir).toBe(1)
  })
  it('can be cleared', () => {
    const at = t(22, 18)
    expect(clearTile(chain(), at).canals[tileIndex(at)]).toBeNull()
  })
  it('report what a machine is missing', () => {
    const lonely = machinesOnly(village({}, [['sawmill', 17, 18]]))
    expect(missing(lonely, lonely.buildings[3]!)).toBe('in')
    const done = chain()
    expect(missing(done, done.buildings[4]!)).toBeNull()
    expect(connections(done, done.buildings[4]!).out).toHaveLength(1)
  })
})

describe('machines', () => {
  it('turn logs into stored planks', () => {
    const { stock } = play(chain(), 60)
    expect(stock.plank).toBeGreaterThan(5)
    expect(stock.log).toBe(0)
  })
  it('do not depend on the frame rate', () => {
    const start = { ...chain(), beavers: newBase(0).beavers }
    let ticked = start
    for (let now = 17; now < 20_000; now += 17) ticked = advance(ticked, now)
    expect(advance(ticked, 20_000)).toEqual(advance(start, 20_000))
  })
  it('work faster at a higher level', () => {
    const better = chain()
    better.buildings = better.buildings.map((b) => ({ ...b, level: b.kind === 'barn' ? 1 : 3 }))
    expect(play(better, 60).stock.plank).toBeGreaterThan(play(chain(), 60).stock.plank * 1.5)
  })
  it('let other goods share the canal, even through a sawmill and past a full shelf', () => {
    let state = chain()
    state.buildings.push({ ...state.buildings[3]!, id: 200, kind: 'berries', x: 15, y: 18 })
    state = dig({ ...state, stock: { ...state.stock, plank: storageCap(state) } }, t(15, 18), t(17, 18))
    expect(play(state, 60).stock).toMatchObject({ plank: BALANCE.barnSpace[0]!, berry: expect.any(Number) })
    expect(play(state, 60).stock.berry).toBeGreaterThan(4)
  })
  it('let the otter fish only after it moved in', () => {
    const early = dig(machinesOnly(village()), t(26, 11), t(26, 14), t(22, 14))
    expect(play(early, 40).stock.fish).toBe(0)
    expect(play({ ...early, damLevel: 2, nextLeakIn: 999 }, 60).stock.fish).toBeGreaterThan(1)
  })
})

describe('dam', () => {
  it('spends goods and waters more land', () => {
    const poor = village()
    expect(raiseDam(poor)).toBe(poor)
    const raised = raiseDam(village({ plank: 12, stone: 15 }))
    expect(raised).toMatchObject({ damLevel: 2, stock: { plank: 2, stone: 0 } })
    expect(hasWater(poor, t(20, 22))).toBe(false)
    expect(hasWater(raised, t(20, 22))).toBe(true)
  })
  it('never dries out the first canals, however many leaks there are', () => {
    const leaks = [12, 18, 24].map((x) => ({ x, repaired: 0 }))
    expect(hasWater({ ...village({}, [], 2), leaks }, t(20, 16))).toBe(true)
  })
  it('has costs that fit in the barns', () => {
    BALANCE.damCosts.forEach((cost, i) => {
      // The best barn level that is reasonable by then, times the barns allowed at this dam level.
      const room = BUILDINGS.barn.limit[i]! * BALANCE.barnSpace[[0, 1, 3, 4, 5, 6, 7, 7][i]!]!
      const full = village(Object.fromEntries(Object.keys(cost).map((k) => [k, room])))
      expect(canPay(full, cost)).toBe(true)
    })
  })
  it('grows to level 9, but only after enough nights', () => {
    const rich = { log: 20000, plank: 20000, stone: 20000, iron: 20000, gold: 20000, crystal: 20000, crate: 20000, tool: 20000, wheel: 20000 }
    let state = village()
    BALANCE.damNights.forEach((nights, i) => {
      if (nights) expect(raiseDam({ ...state, nights: nights - 1, stock: { ...state.stock, ...rich } }).damLevel).toBe(i + 1)
      state = raiseDam({ ...state, nights, stock: { ...state.stock, ...rich } })
      expect(state.damLevel).toBe(i + 2)
    })
    expect(reload(state, 0)?.damLevel).toBe(9)
    expect(raiseDam(state)).toBe(state)
  })
  it('has every number for every level', () => {
    const levels = BALANCE.damCosts.length + 1
    expect(BALANCE.damNights).toHaveLength(levels - 1)
    for (const list of [BALANCE.waterWidth, BALANCE.waterDepth, BALANCE.leakEverySeconds]) expect(list).toHaveLength(levels)
    for (const { limit } of Object.values(BUILDINGS)) expect(limit).toHaveLength(levels)
    expect(BALANCE.barnSpace).toHaveLength(BUILDINGS.barn.costs.length)
    for (const list of [BALANCE.tower.damage, BALANCE.tower.range]) expect(list).toHaveLength(BUILDINGS.tower.costs.length)
    // A save must be able to hold everything the barns can.
    expect(MAX_STOCK).toBeGreaterThan(BUILDINGS.barn.limit.at(-1)! * BALANCE.barnSpace.at(-1)!)
  })
})

describe('kitchen and friendship', () => {
  it('cooks from storage, and a favourite dish earns a heart', () => {
    const open = machinesOnly(village({ fish: BALANCE.recipes.pie.needs.fish, berry: BALANCE.recipes.pie.needs.berry! + 1 }, [['kitchen', 14, 14]], 2))
    const busy = cook(open, 'pie')
    expect(cook(busy, 'jam')).toBe(busy)
    const served = collectDish(play(busy, BALANCE.recipes.pie.seconds + 1))
    expect(served.stock).toMatchObject({ pie: 1, fish: 0, berry: 1 })
    const loved = feed(served, 'otter')
    expect(loved.hearts.otter).toBe(1)
    expect(canalSpeed(loved)).toBeGreaterThan(canalSpeed(served))
    expect(feed(loved, 'otter')).toBe(loved)
  })
  it('needs a kitchen', () => {
    const none = village({ fish: 9, berry: 9 }, [], 2)
    expect(cook(none, 'pie')).toBe(none)
  })
})

describe('saving', () => {
  it('keeps the village; beavers only choose a new task', () => {
    const state = play({ ...chain(), beavers: newBase(0).beavers, damLevel: 2 }, 50)
    const loaded = reload(state, state.updatedAt)
    const calm = { path: [], task: null, work: 0, rest: 0, carry: expect.anything() }
    expect(loaded).toEqual({ ...state, beavers: state.beavers.map((b) => ({ ...b, ...calm, carry: b.carry?.count ? b.carry : null })) })
  })
  it('rejects broken saves and repairs impossible values', () => {
    for (const bad of ['', '{', 'null', '{"version":99,"state":{}}', '{"version":3,"state":{}}']) {
      expect(decodeSave(bad, 0)).toBeNull()
    }
    const odd = { ...newBase(0), stock: { ...newBase(0).stock, plank: -5 }, damLevel: 40, beavers: [], updatedAt: 9e15 }
    const fixed = reload(odd, 1000)
    expect(fixed).toMatchObject({ stock: { plank: 0 }, damLevel: 9, updatedAt: 1000 })
    expect(fixed?.beavers).toHaveLength(1)
    expect(reload({ ...newBase(0), rock: [1, 2] }, 0)?.rock).toEqual([])
  })
  it('moves goods, dam and friendships over from the first small map', () => {
    const old = { damLevel: 2, stock: { log: 7, plank: 31, pie: 1 }, hearts: { beaver: 1, otter: 3 }, otterMet: true }
    expect(decodeSave(JSON.stringify({ version: 2, state: old }), 0)?.places.valley).toMatchObject({
      damLevel: 2, otterMet: true, stock: { plank: 31, pie: 1 }, hearts: { village: 1, otter: 3 },
    })
  })
})

describe('being away', () => {
  it('earns about the same as playing live', () => {
    const start = { ...chain(), nextLeakIn: 999 }
    const live = play(start, 150).stock.plank
    expect(live).toBeLessThan(60)
    expect(Math.abs(advance(start, 150_000).stock.plank - live)).toBeLessThanOrEqual(3)
  })
  it('fills the barn at most', () => {
    expect(advance(chain(), 86_400_000).stock.plank).toBe(BALANCE.barnSpace[0])
  })
})
