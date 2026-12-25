import { describe, expect, it } from 'vitest'
import { BALANCE } from './balance'
import { advance } from './advance'
import { newBase, type BaseState } from './base'
import { clearTile, fits, limitOf, moveBuilding, placeBuilding, placeDecor, upgradeBuilding } from './build'
import { assignJob } from './beaver'
import { BUILDINGS } from './catalog'
import { LANDS } from './lands'
import { tileIndex } from './map'
import { play, t, village } from './testkit'
import { findPath } from './walk'
import { oreSeconds, workSpeed } from './village'

const rich = { log: 60, stone: 60, plank: 60 }
const withJob = (state: BaseState, job: BaseState['beavers'][0]['job']): BaseState => ({
  ...state,
  beavers: state.beavers.map((b) => ({ ...b, job })),
})
const lodge = (state: BaseState) => state.buildings[0]!

describe('placing buildings', () => {
  it('needs free, dry ground inside the map', () => {
    const base = newBase(0)
    expect(fits(base, 'sawmill', t(17, 18))).toBe(true)
    expect(fits(base, 'sawmill', t(18, 12))).toBe(false) // lodge
    expect(fits(base, 'nursery', LANDS.valley.deposits[0]!)).toBe(false)
    expect(fits(base, 'nursery', LANDS.valley.plants[0]!)).toBe(false)
    expect(fits(base, 'nursery', t(20, 9))).toBe(false) // towpath along the dam
    expect(fits(base, 'sawmill', t(39, 33))).toBe(false)
  })
  it('costs goods, and a beaver builds it', () => {
    const placed = placeBuilding(village({ log: 12 }), 'sawmill', t(17, 18))
    expect(placed.stock.log).toBe(0)
    expect(placed.buildings[3]).toMatchObject({ level: 0, site: { done: 0 } })
    expect(play(placed, 40).buildings[3]).toMatchObject({ level: 1, site: null })
  })
  it('respects costs and limits', () => {
    const poor = village()
    expect(placeBuilding(poor, 'sawmill', t(17, 18))).toBe(poor)
    const second = village(rich, [['lodge', 14, 14]])
    expect(limitOf(second, 'lodge')).toBe(2)
    expect(placeBuilding(second, 'lodge', t(17, 18))).toBe(second)
  })
  it('can move a building for free, also by one tile', () => {
    const base = newBase(0)
    expect(moveBuilding(base, 1, t(16, 11)).buildings[0]).toMatchObject({ x: 16, y: 11 })
    expect(moveBuilding(base, 1, t(21, 14))).toBe(base)
  })
  it('places and clears decorations', () => {
    const path = placeDecor(village({ stone: 1 }), 'path', t(20, 13))
    expect(path.decor[tileIndex(t(20, 13))]).toBe('path')
    expect(path.stock.stone).toBe(0)
    expect(clearTile(path, t(20, 13)).decor[tileIndex(t(20, 13))]).toBeNull()
  })
})

describe('hard ore', () => {
  it('takes longer, and longer still without experience', () => {
    const [novice, master] = [0, BALANCE.skill.ranks.at(-1)!]
    const ores = ['stone', 'iron', 'gold', 'crystal'] as const
    const slower = (practice: number) => ores.map((o) => oreSeconds(o, practice))
    for (const times of [slower(novice), slower(master)]) expect([...times].sort((a, b) => a - b)).toEqual(times)
    expect(oreSeconds('crystal', novice)).toBeGreaterThan(2 * oreSeconds('crystal', master))
    expect(oreSeconds('stone', novice)).toBe(oreSeconds('stone', master))
  })
})

describe('beaver families', () => {
  it('grow with their lodge', () => {
    let state = { ...village(), nextLeakIn: 9999 }
    const seen: string[] = []
    for (let level = 1; level <= 5; level++) {
      if (level > 1) {
        state = upgradeBuilding({ ...state, stock: { ...state.stock, log: 300, stone: 300, plank: 300, fish: 300, berry: 300 } }, 1)
        expect(lodge(state).site).not.toBeNull()
        state = play(state, 75)
      }
      expect(lodge(state).level).toBe(level)
      seen.push(state.beavers.map((b) => (b.grown ? `A${b.tier}` : 'baby')).join(' '))
    }
    expect(seen).toEqual(['A1', 'A1 baby', 'A2 baby', 'A2 A1 baby', 'A3 A2 A1 baby'])
    expect(new Set(state.beavers.map((b) => b.name)).size).toBe(4)
  })
  it('charges 20 stone and 3 planks for the second level', () => {
    expect(BUILDINGS.lodge.costs[1]).toEqual({ stone: 20, plank: 3 })
    const poor = village({ stone: 20, plank: 2 })
    expect(upgradeBuilding(poor, 1)).toBe(poor)
  })
  it('children do not work', () => {
    const base = newBase(0)
    const child = { ...base, beavers: base.beavers.map((b) => ({ ...b, grown: false })) }
    expect(play(child, 60).stock).toEqual(base.stock)
  })
})

describe('jobs', () => {
  it('decide what a beaver gathers', () => {
    const logs = play(withJob(village(), 'lumberjack'), 60).stock
    const stones = play(withJob(village(), 'miner'), 60).stock
    expect(logs.log).toBeGreaterThan(5)
    expect(logs.stone).toBe(0)
    expect(stones.stone).toBeGreaterThan(5)
    expect(stones.log).toBe(0)
  })
  it('can be changed for grown beavers only', () => {
    const base = newBase(0)
    expect(assignJob(base, 4, 'miner').beavers[0]).toMatchObject({ job: 'miner', task: null })
    const child = { ...base, beavers: base.beavers.map((b) => ({ ...b, grown: false })) }
    expect(assignJob(child, 4, 'miner')).toBe(child)
  })
  it('make helpers gather both', () => {
    const { log, stone } = play(village(), 120).stock
    expect(Math.min(log, stone)).toBeGreaterThan(2)
  })
  it('and outfits make work faster', () => {
    const state = newBase(0)
    const helper = state.beavers[0]!
    const miner = { ...helper, job: 'miner' as const }
    expect(workSpeed(state, miner, 'miner')).toBeGreaterThan(workSpeed(state, helper, 'miner'))
    expect(workSpeed(state, { ...miner, tier: 3 }, 'miner')).toBeGreaterThan(workSpeed(state, miner, 'miner'))
  })
  it('let helpers repair leaks', () => {
    const leaking = { ...village({}, [], 2), leaks: [{ x: 14, repaired: 0 }] }
    expect(play(leaking, 25).leaks).toHaveLength(0)
    expect(play(withJob(leaking, 'miner'), 25).leaks).toHaveLength(1)
  })
})

describe('walking', () => {
  it('goes around buildings and never through rocks', () => {
    const base = newBase(0)
    const path = findPath(base, t(16, 11), (p) => p.x === 19 && p.y === 11)!
    expect(path.length).toBeGreaterThan(3)
    expect(path.some((p) => p.x >= 17 && p.x <= 18 && p.y >= 11 && p.y <= 12)).toBe(false)
  })
  it('gives up when there is no way', () => {
    expect(findPath(newBase(0), t(20, 13), () => false)).toBeNull()
  })
})

describe('a whole opening', () => {
  it('finishes building work during a long absence', () => {
    const placed = placeBuilding(village(rich), 'sawmill', t(17, 18))
    expect(advance(placed, 3_600_000).buildings[3]?.level).toBe(1)
  })
  it('starts with enough to build a sawmill straight away', () => {
    expect(placeBuilding(newBase(0), 'sawmill', t(17, 18)).buildings).toHaveLength(4)
  })
})
