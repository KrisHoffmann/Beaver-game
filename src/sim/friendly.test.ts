import { describe, expect, it } from 'vitest'
import { readMore } from '../online/more'
import { BALANCE } from './balance'
import type { BaseState } from './base'
import { lootOf, settleRaids, squadOf, starsFor, startFriendly } from './friendly'
import type { Fox, Raid } from './raid'
import { newRealm, put, type Realm } from './realm'
import { play, village } from './testkit'
import { workSpeed } from './village'
import { lightOn, reachOf, slowedBy, stepTowers } from './watch'

const F = BALANCE.friendly
const team = (size: number): Realm => {
  const base = village({ herb: 100 }, [], 3)
  const guards = Array.from({ length: size }, (_, i) => ({ ...base.beavers[0]!, id: 500 + i, job: 'guard' as const, grown: true }))
  return put(newRealm(0), { ...base, beavers: [...base.beavers, ...guards] })
}
const target = (extra: Parameters<typeof village>[1] = []): BaseState => ({ ...village({ plank: 200, log: 50 }, extra, 3), prowl: Infinity, beavers: [], leaks: [], nextLeakIn: 9999 })

describe('raids between friends', () => {
  it('send the best guards, but not too many', () => {
    expect(squadOf(team(3), 'west', 'strong').strength).toHaveLength(3)
    expect(squadOf(team(20), 'west', 'strong').strength).toHaveLength(F.most)
  })
  it('take goods from an open village, and nothing else changes', () => {
    const before = target()
    const after = play(startFriendly(before, squadOf(team(4), 'south', 'sneaky')), 90)
    expect(after.raid).toBeNull()
    expect(after.report).toMatchObject({ total: 4, chased: 0 })
    expect(after.nights).toBe(before.nights)
    expect(lootOf(after.report!).plank).toBeGreaterThan(0)
    expect(starsFor(after.report!.chased, 4)).toBe(3)
  })
  it('fail against a good defence', () => {
    const towers = [[18, 16], [22, 16], [18, 13], [22, 19]].map(([x, y]) => ['tower', x, y, 4] as ['tower', number, number, number])
    const { report } = play(startFriendly(target(towers), squadOf(team(4), 'south', 'sneaky')), 120)
    expect(starsFor(report!.chased, report!.total)).toBe(0)
  })
  it('never take more than agreed, and count once', () => {
    const loot = lootOf({ stolen: { plank: 500, log: 500, stone: 500, iron: 500, gold: 500 } })
    expect(Object.values(loot).reduce((a, b) => a + b, 0)).toBe(F.mostLoot)
    expect(Math.max(...Object.values(loot))).toBe(F.mostPerGood)
    const home = put(newRealm(0), village({ plank: 50 }, [], 3))
    const raid = { id: 7, from: 'Test', stars: 2, loot: { plank: 20 } }
    const once = settleRaids(home, [raid])
    expect(once.places.valley.stock.plank).toBe(30)
    expect(settleRaids(once, [raid])).toBe(once)
    const won = settleRaids(home, [{ ...raid, id: 8, stars: 0, loot: {} }])
    expect(won.places.valley.stock.gold).toBe(F.prize.gold)
  })
})

describe('what the server says', () => {
  it('is read with care', () => {
    expect(readMore('no')).toBeNull()
    const more = readMore({ open: 'yes', project: { stage: 99, needs: { log: 5, cheese: 3 }, given: null, gifts: [{ name: '<b>x', total: -4 }] }, members: [null], raids: [{ id: 1, from: 5, stars: 9, loot: { log: 1e12 } }] })!
    expect(more).toMatchObject({ open: false, members: [], project: { stage: 5, needs: { log: 5 }, gifts: [{ name: 'bx', total: 0 }] }, raids: [{ from: 'A friend', stars: 3 }] })
  })
  it('makes everybody work faster when the lighthouse grows', () => {
    const base = village({}, [], 3)
    const lit = { ...base, shared: { ...base.shared, colony: 3 } }
    expect(workSpeed(lit, base.beavers[0]!, 'miner')).toBeGreaterThan(workSpeed(base, base.beavers[0]!, 'miner'))
  })
})

describe('new defences', () => {
  const fox = (x: number, y: number, id = 1): Fox => ({ id, kind: 'thief', chief: false, health: 100, full: 100, den: { x, y }, x, y, path: [{ x, y }], phase: 'in', broke: 0, work: 0, loot: null })
  it('slow raiders among the bees, only inside the circle', () => {
    const state = target([['hive', 20, 20, 1]])
    const reach = reachOf('hive', 1)!
    expect(slowedBy(state, fox(20 + Math.floor(reach), 20))).toBeLessThan(1)
    expect(slowedBy(state, fox(20 + reach + 1, 20))).toBe(1)
  })
  it('light up towers near a signal fire', () => {
    const state = target([['beacon', 20, 20, 1], ['tower', 24, 20, 1], ['tower', 34, 20, 1]])
    const towers = state.buildings.filter((b) => b.kind === 'tower')
    expect(towers.map((b) => lightOn(state, b) > 0)).toEqual([true, false])
  })
  it('hit a whole group with a catapult, but nobody outside its reach', () => {
    const state = structuredClone(target([['catapult', 20, 20, 1]]))
    const raid = { foxes: [fox(26, 20, 1), fox(27, 20, 2), fox(38, 20, 3)], shots: [], guards: {} } as unknown as Raid
    for (let i = 0; i < 40; i++) stepTowers(state, raid, 0.05)
    expect(raid.foxes.map((f) => f.health < 100)).toEqual([true, true, false])
  })
})
