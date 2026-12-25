import { describe, expect, it } from 'vitest'
import { advance } from './advance'
import type { BaseState } from './base'
import { BARRIERS } from './catalog'
import { BALANCE } from './balance'
import { broken, repairBuildings } from './build'
import { frontsOf } from './fronts'
import { packOf } from './pack'
import { heartPower } from './village'
import { tileIndex } from './map'
import { chiefComes, packSize, rewardFor, startRaid } from './raid'
import { play, reload, t, village } from './testkit'
import { findPath } from './walk'

const goods = { log: 40, plank: 30, stone: 30 }
/** A village the foxes know about. */
const ready = (extra: Parameters<typeof village>[1] = [], guard = false): BaseState => {
  const base = village(goods, extra)
  return {
    ...base,
    buildings: base.buildings.map((b) => (b.id === 1 ? { ...b, level: 2 } : b)),
    beavers: base.beavers.map((b) => ({ ...b, job: guard ? ('guard' as const) : ('helper' as const), rest: 0 })),
  }
}
const towers: Parameters<typeof village>[1] = [['tower', 20, 16, 3], ['tower', 23, 16, 3], ['tower', 20, 13, 3]]

describe('a night', () => {
  it('starts only when foxes know the village, and only once', () => {
    const young = village(goods)
    expect(startRaid(young)).toBe(young)
    const night = startRaid(ready())
    expect(night.raid).toMatchObject({ waiting: 2, total: 2 })
    expect(startRaid(night)).toBe(night)
  })
  it('without defence costs goods, but never progress', () => {
    const { report, stock, nights, raid, buildings } = play(startRaid(ready()), 90)
    expect(raid).toBeNull()
    expect(report).toMatchObject({ won: false, chased: 0, total: 2 })
    expect(Object.values(report!.stolen).reduce((a, b) => a + b, 0)).toBe(12)
    expect(stock.log).toBeLessThan(40)
    expect(nights).toBe(0)
    expect(buildings).toHaveLength(3)
  })
  it('is won by towers, and rewarded', () => {
    const { report, nights, stock } = play(startRaid({ ...ready(towers), beavers: [] }), 90)
    expect(report).toMatchObject({ won: true, chased: 2 })
    expect(nights).toBe(1)
    expect(stock).toMatchObject({ log: 40, plank: 36, stone: 38 })
  })
  it('can be won by a guard in the first night', () => {
    expect(play(startRaid(ready([], true)), 90).report?.chased).toBeGreaterThan(0)
  })
  it('gets harder, with a chief every fifth night', () => {
    const at = (nights: number) => ({ ...ready(), nights })
    expect(packSize(at(6))).toBeGreaterThan(packSize(at(0)))
    expect([3, 4, 5].map(chiefComes)).toEqual([false, true, false])
    expect(rewardFor(at(4)).stone).toBeGreaterThan(rewardFor(at(0)).stone!)
    expect(play({ ...startRaid({ ...ready(towers), nights: 14 }) }, 150).report?.chased).toBeLessThan(16)
  })
  it('comes from one side first, and from more sides later', () => {
    const at = (nights: number): BaseState => ({ ...ready(), nights })
    const sides = (nights: number) => new Set(frontsOf(at(nights)).map((f) => f.side)).size
    expect([0, 1, 3, 4, 12].map(sides)).toEqual([1, 2, 2, 3, 3])
    expect(new Set(Array.from({ length: 12 }, (_, n) => frontsOf(at(n))[0]!.side)).size).toBe(3)
    const road = { ...at(6), place: 'snow' as const, link: { kind: 'road' as const, level: 1 } }
    expect(frontsOf(road).some((f) => f.side === 'west')).toBe(false)
  })
  it('sends raiders out where the tracks were', () => {
    const start = { ...ready(), nights: 5 }
    const dens = play(startRaid(start), 12).raid!.foxes.map((f) => f.den)
    expect(dens.length).toBeGreaterThan(3)
    for (const den of dens) expect(Math.min(...frontsOf(start).map(({ at }) => Math.hypot(at.x - den.x, at.y - den.y)))).toBeLessThan(8)
  })
  it('brings boars and badgers later, who want other buildings', () => {
    const at = (nights: number): BaseState => ({ ...ready([['tower', 20, 17], ['sawmill', 14, 14]]), nights })
    expect(packOf(at(1), packSize(at(1)))).toEqual({ thief: 3, boar: 0, badger: 0, ram: 0 })
    expect(packOf(at(2), packSize(at(2))).boar).toBeGreaterThan(0)
    expect(packOf(at(6), packSize(at(6))).badger).toBeGreaterThan(0)
    // Nothing to break: then they are all thieves.
    expect(packOf({ ...ready(), nights: 6 }, 8)).toEqual({ thief: 8, boar: 0, badger: 0, ram: 0 })
  })
  it('breaks buildings, which stay broken until the player pays', () => {
    const start = { ...ready([['sawmill', 14, 14]]), nights: 2, beavers: [] }
    const night = play(startRaid(start), 120)
    const mill = (s: BaseState) => s.buildings.find((b) => b.kind === 'sawmill')!
    expect(mill(night).site).toMatchObject({ repair: true, owed: true })
    expect(night.report!.damaged).toBeGreaterThan(0)
    expect(mill(reload(night, night.updatedAt)!).site?.owed).toBe(true)
    const crew = { ...night, beavers: ready().beavers, stock: { ...night.stock, log: 50, stone: 50 } }
    expect(mill(play(crew, 60)).site?.owed).toBe(true)
    expect(mill(advance(crew, crew.updatedAt + 3_600_000)).site?.owed).toBe(true)
    const paid = repairBuildings(crew, null)
    expect(paid.stock.log).toBeLessThan(50)
    expect(broken(paid)).toHaveLength(0)
    expect(mill(play(paid, 60)).site).toBeNull()
    const poor = { ...crew, stock: { ...crew.stock, log: 0 } }
    expect(repairBuildings(poor, null)).toBe(poor)
  })
  it('ends the feast when the chief is beaten', () => {
    const base = { ...ready([...towers, ['tower', 23, 13, 4], ['tower', 18, 15, 4]]), hearts: { village: 5, otter: 2, walrus: 0 } }
    const won = (nights: number) => play(startRaid({ ...base, nights }), 150)
    expect(won(0)).toMatchObject({ nights: 1, hearts: { village: 5 } })
    expect(won(4)).toMatchObject({ nights: 5, hearts: { village: 0, otter: 0 } })
    expect(heartPower(base, 'village')).toBe(5 + BALANCE.feastHearts)
  })
  it('gives stolen goods back when the thief is caught', () => {
    const night = play(startRaid(ready()), 0)
    const fox = { id: 900, kind: 'thief' as const, chief: false, health: 0, full: 5, den: t(0, 20), x: 5, y: 20, path: [t(4, 20)], phase: 'out' as const, broke: 0, work: 0, loot: { good: 'log' as const, count: 6 } }
    const caught = { ...night, stock: { ...night.stock, log: 34 }, raid: { ...night.raid!, waiting: 0, total: 1, foxes: [fox], stolen: { log: 6 } } }
    const after = play(caught, 1)
    expect(after.stock.log).toBe(40)
    expect(after.report).toMatchObject({ won: true, stolen: { log: 0 } })
  })
  it('never happens while the player is away', () => {
    const away = advance(startRaid(ready()), 3_600_000)
    expect(away.raid).toBeNull()
    expect(away.report).toBeNull()
    expect(away.stock.plank).toBe(30)
  })
  it('gives the same result at any frame rate', () => {
    const start = startRaid(ready(towers, true))
    let ticked = start
    for (let now = 17; now < 20_000; now += 17) ticked = advance(ticked, now)
    expect(advance(ticked, 20_000)).toEqual(advance(start, 20_000))
  })
  it('keeps count of nights in the save', () => {
    expect(reload({ ...ready(), nights: 7 }, 0)?.nights).toBe(7)
  })
})

describe('walls', () => {
  /** A ring around the barn at (21,14). */
  const ring = (kind: 'fence' | 'wall', gateAt?: [number, number]): BaseState => {
    const base = ready()
    const decor = [...base.decor]
    for (let x = 19; x <= 24; x++) for (let y = 12; y <= 17; y++) {
      if (x === 19 || x === 24 || y === 12 || y === 17) decor[tileIndex(t(x, y))] = gateAt && x === gateAt[0] && y === gateAt[1] ? 'gate' : kind
    }
    return { ...base, decor }
  }
  const inside = (p: { x: number; y: number }) => p.x === 20 && p.y === 14
  it('stop beavers, except at a gate', () => {
    expect(findPath(ring('wall'), t(18, 14), inside)).toBeNull()
    expect(findPath(ring('wall', [19, 15]), t(18, 14), inside)?.some((p) => p.x === 19 && p.y === 15)).toBe(true)
  })
  it('hold foxes up until they bite through', () => {
    const at = (s: BaseState, seconds: number) => play(startRaid(s), seconds)
    const broken = (s: BaseState, was: BaseState) => was.decor.filter((d, i) => d && !s.decor[i]).length
    const fence = ring('fence')
    expect(broken(at(fence, 90), fence)).toBeGreaterThan(0)
    expect(BARRIERS.wall).toBeGreaterThan(BARRIERS.fence!)
    const seconds = (s: BaseState) => {
      let n = 0
      for (let now = startRaid(s); now.raid && n < 150; n++) now = play(now, 1)
      return n
    }
    expect(seconds(ring('wall'))).toBeGreaterThan(seconds(ready()) + 5)
  })
  it('make foxes look for an opening', () => {
    const open = ring('wall')
    open.decor[tileIndex(t(21, 17))] = null
    const path = findPath(open, t(15, 14), inside, true)!
    expect(path.some((p) => p.x === 21 && p.y === 17)).toBe(true)
  })
})
