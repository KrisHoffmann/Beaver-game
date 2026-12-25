import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import { BALANCE } from './balance'
import { type BaseState } from './base'
import { moveBuilding, placeBuilding, placeDecor, turnBuilding } from './build'
import { DECOR, STRONGER } from './catalog'
import { chooseCargo } from './factory'
import type { RawGood } from './goods'
import { energy, foodPerMinute, isHungry } from './hunger'
import { collectDish, feed, heartCost, keepCooking } from './kitchen'
import { tileIndex } from './map'
import { packOf } from './pack'
import { packSize, startRaid } from './raid'
import { dig, machinesOnly, play, reload, t, village } from './testkit'
import { joined, rebuildWalls, rubbleCost, upgradeWalls } from './walls'

const buildingOf = (s: BaseState, id: number) => s.buildings.find((b) => b.id === id)!
const calm = (s: BaseState): BaseState => ({ ...s, leaks: [], nextLeakIn: 600 })

/** Two docks (100, 101) that share one canal to a smithy (102), and its way to the barn. */
const forge = (iron = 60, log = 60): BaseState => {
  const base = calm(machinesOnly(village({ iron, log }, [['dock', 12, 16], ['dock', 14, 16], ['smithy', 16, 18], ['barn', 16, 22]], 5)))
  const lines = dig(dig(dig(base, t(12, 16), t(12, 17), t(16, 17), t(16, 18)), t(14, 16), t(14, 17)), t(17, 19), t(17, 22))
  return chooseCargo(chooseCargo(lines, 100, 'iron'), 101, 'log')
}

describe('production lines', () => {
  it('ship goods from the barn and make tools out of two of them', () => {
    const start = forge()
    const now = play(start, 180)
    expect(now.stock.tool).toBeGreaterThan(5)
    expect(now.stock.iron).toBeLessThan(start.stock.iron)
  })
  it('do not jam when one good runs out for a while', () => {
    const now = play(forge(200, 0), 120)
    expect(now.stock.tool).toBe(0)
    const later = play({ ...now, stock: { ...now.stock, log: 60 } }, 180)
    expect(later.stock.tool).toBeGreaterThan(3)
  })
  it('never make more from nothing during a long absence', () => {
    const start = forge(100, 100)
    const now = advance(start, start.updatedAt + 8 * 3_600_000)
    expect(now.stock.tool).toBeLessThanOrEqual(50)
    expect(now.stock.iron).toBeGreaterThanOrEqual(0)
  })
  it('keep what is inside when saving, and read old sawmills', () => {
    const start = play(forge(), 40)
    const back = reload(start, start.updatedAt)!
    expect(buildingOf(back, 102).holds).toEqual(buildingOf(start, 102).holds)
    expect(buildingOf(back, 100).ships).toBe('iron')
  })
  it('only ship what a machine can use, and give loaded goods back', () => {
    const loaded = play(forge(), 30)
    const dock = buildingOf(loaded, 100)
    expect(chooseCargo(loaded, 100, null).stock.iron).toBe(loaded.stock.iron + dock.output)
    expect(chooseCargo(loaded, 100, 'fish' as RawGood)).toBe(loaded)
  })
})

describe('turning buildings', () => {
  it('goes round in four steps, stays after moving and saving', () => {
    const base = village({ log: 50 })
    const placed = placeBuilding(base, 'sawmill', t(17, 16), 1)
    const { id } = placed.buildings[placed.buildings.length - 1]!
    const turned = turnBuilding(placed, id)
    expect(buildingOf(turned, id).facing).toBe(2)
    expect(buildingOf(moveBuilding(turned, id, t(17, 19)), id).facing).toBe(2)
    expect(buildingOf(reload(turned, 0)!, id).facing).toBe(2)
    expect(buildingOf(turnBuilding(turnBuilding(turned, id), id), id).facing).toBe(0)
  })
})

describe('walls', () => {
  const line = (kind: 'fence' | 'wall', stock = {}) => {
    const base = calm(village({ log: 50, stone: 100, ...stock }))
    return [12, 13, 14].reduce((s, x) => placeDecor(s, kind, t(x, 20)), base)
  }
  it('get stronger for the difference in price, one or the whole line', () => {
    const start = line('wall', { iron: 100 })
    const at = tileIndex(t(12, 20))
    expect(joined(start, at)).toHaveLength(3)
    const one = upgradeWalls(start, at, false)
    expect(one.decor[at]).toBe('ironwall')
    expect(one.stock).toMatchObject({ iron: 98, stone: start.stock.stone })
    expect(upgradeWalls(start, at, true).decor.filter((d) => d === 'ironwall')).toHaveLength(3)
    // Two pieces, and then the iron is gone.
    expect(upgradeWalls({ ...start, stock: { ...start.stock, iron: 5 } }, at, true).decor.filter((d) => d === 'ironwall')).toHaveLength(2)
  })
  it('can be drawn over weaker ones, but not the other way round', () => {
    const start = line('fence')
    expect(placeDecor(start, 'wall', t(13, 20)).decor[tileIndex(t(13, 20))]).toBe('wall')
    const strong = line('wall')
    expect(placeDecor(strong, 'fence', t(13, 20))).toBe(strong)
  })
  it('always become stronger', () => {
    expect(STRONGER).toMatchObject({ fence: 'wall', wall: 'ironwall', ironwall: 'crystalwall' })
  })
  it('are knocked down by rams, and can be put back', () => {
    const start = { ...line('fence'), nights: 6, beavers: [] }
    const pack = packOf({ ...start, nights: 6 }, packSize(start))
    expect(pack.ram).toBeGreaterThan(0)
    const after = play(startRaid(start), 150)
    expect(after.raid).toBeNull()
    expect(after.rubble.length).toBeGreaterThan(0)
    expect(rubbleCost(after).log).toBe(after.rubble.length * DECOR.fence.log!)
    const fixed = rebuildWalls({ ...after, stock: { ...after.stock, log: 50 } })
    expect(fixed.rubble).toEqual([])
    expect(fixed.decor.filter((d) => d === 'fence')).toHaveLength(3)
    expect(reload(after, after.updatedAt)?.rubble).toEqual(after.rubble)
  })
})

describe('food', () => {
  it('is eaten from the barn, only in a bigger valley', () => {
    const small = play(calm(village({ berry: 10 }, [], 2)), 400)
    expect(small.stock.berry).toBe(10)
    const big = play({ ...calm(village({ berry: 10 }, [], 3)) }, 400)
    expect(big.stock.berry).toBeLessThan(10)
    expect(foodPerMinute(big)).toBeGreaterThan(0)
  })
  it('makes animals slow when there is none, and quick again after a meal', () => {
    const hungry = play(calm(village({}, [], 3)), BALANCE.hunger.seconds + 5)
    const grown = hungry.beavers.find((b) => b.grown)!
    expect(isHungry(grown)).toBe(true)
    expect(energy(grown)).toBeLessThan(1)
    const fed = play({ ...hungry, stock: { ...hungry.stock, fish: 20 } }, 1)
    expect(fed.beavers.some(isHungry)).toBe(false)
    expect(reload(hungry, hungry.updatedAt)!.beavers.find((b) => b.id === grown.id)!.food).toBe(0)
  })
})

describe('feasts', () => {
  it('ask for more dishes with every heart', () => {
    let state = village({ jam: BALANCE.heartCosts.reduce((a, b) => a + b, 0) }, [], 2)
    expect(BALANCE.heartCosts).toHaveLength(BALANCE.maxHearts)
    BALANCE.heartCosts.forEach((n, i) => {
      expect(heartCost(state, 'village')).toEqual({ jam: n })
      expect(feed({ ...state, stock: { ...state.stock, jam: n - 1 } }, 'village').hearts.village).toBe(i)
      state = feed(state, 'village')
    })
    expect(state).toMatchObject({ hearts: { village: BALANCE.maxHearts }, stock: { jam: 0 } })
  })
  it('can be cooked for without looking after the kitchen', () => {
    const { needs, seconds } = BALANCE.recipes.jam
    const base = calm(machinesOnly(village({ berry: needs.berry! * 3 }, [['kitchen', 14, 18]], 2)))
    const done = play(keepCooking(base, 'jam'), seconds * 3 + 5)
    expect(done.stock).toMatchObject({ jam: 3, berry: 0 })
    expect(collectDish(done)).toBe(done)
  })
})

describe('thieves by daylight', () => {
  const big = (damLevel: number) => ({ ...calm(village({ log: 100 }, [], damLevel)), nights: 7, prowl: 2 })
  it('come by themselves to a big valley, without ending the working day', () => {
    expect(play(big(4), 10).raid).toBeNull()
    const now = play(big(5), 6)
    expect(now.raid).toMatchObject({ day: true })
    const after = play(now, 150)
    expect(after.raid).toBeNull()
    expect(after).toMatchObject({ nights: 7, report: null })
    expect(after.prowl).toBeGreaterThan(300)
    expect(after.stock.log + after.stock.stone).toBeGreaterThan(0)
  })
  it('never come while nobody is there', () => {
    const start = big(5)
    expect(advance(start, start.updatedAt + 3_600_000)).toMatchObject({ raid: null })
  })
})
