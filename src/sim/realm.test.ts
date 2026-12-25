import { describe, expect, it } from 'vitest'
import { newBase, type BaseState } from './base'
import { markRock, moveBuilding, placeBuilding, repairBuildings } from './build'
import { CHARMS, drawCards } from './charms'
import { LANDS, veinAt } from './lands'
import { COLS, tileIndex } from './map'
import { startRaid } from './raid'
import { advanceRealm, buildRoad, digTunnel, found, foundLock, goTo, newRealm, put, setFlow, type Realm } from './realm'
import { decodeSave, encodeSave } from './save'
import { play, t, village } from './testkit'
import { bonus, chooseCharm, guildMost, practise, raiseGuild, rankOf, staffGuild, workSpeed } from './village'

const rich = { log: 400, plank: 400, stone: 400, iron: 400, gold: 400, crystal: 400, herb: 400 }
const realm = (...outposts: ('cave' | 'snow')[]): Realm =>
  outposts.reduce((r, p) => found(r, p, 0), put(newRealm(0), village(rich, [['guild', 14, 14, 2]], 2)))
const run = (r: Realm, seconds: number): Realm => {
  let next = r
  for (let now = 1; now <= seconds; now++) next = advanceRealm(next, now * 1000)
  return next
}

describe('outposts', () => {
  it('need a deeper lake, goods, and the cave before the snow', () => {
    const young = newRealm(0)
    expect(foundLock(young, 'cave')).toBe('dam')
    expect(found(young, 'cave', 0)).toBe(young)
    const start = realm()
    expect(foundLock(start, 'snow')).toBe('cave')
    const cave = found(start, 'cave', 0)
    expect(cave.places.cave).toMatchObject({ place: 'cave', threat: 3600 })
    expect(cave.places.valley.stock.stone).toBe(360)
    expect(goTo(start, 'snow')).toBe(start)
    expect(goTo(cave, 'cave').at).toBe('cave')
  })
  it('keep their own goods until a tunnel connects them', () => {
    const cut = realm('cave')
    cut.places.cave!.stock.iron = 30
    cut.places.valley.stock.iron = 0
    cut.places.cave!.beavers = []
    expect(run(cut, 60).places.valley.stock.iron).toBe(0)
    const linked = digTunnel(cut, 'cave')
    expect(linked.places.cave!.link).toEqual({ kind: 'tunnel', level: 1 })
    const after = run(linked, 60).places
    expect(after.valley.stock.iron).toBeGreaterThan(15)
    expect(after.valley.stock.iron + after.cave!.stock.iron).toBe(30)
  })
  it('can be supplied from home', () => {
    let r = digTunnel(realm('cave'), 'cave')
    r.places.cave!.beavers = []
    r = put(r, setFlow(r.places.cave!, 'plank'))
    expect(r.places.cave!.flow.plank).toBe('out')
    expect(run(r, 60).places.cave!.stock.plank).toBeGreaterThan(20)
    const home = setFlow(r.places.cave!, 'plank')
    expect(home.flow.plank).toBe('home')
    expect(setFlow(home, 'plank').flow.plank).toBeUndefined()
  })
  it('can get a walled road to the snow, which is stronger and dearer', () => {
    const r = buildRoad(realm('cave', 'snow'))
    expect(r.places.snow!.link).toEqual({ kind: 'road', level: 1 })
    expect(r.places.valley.stock.stone).toBe(400 - 40 - 60 - 260)
    expect(buildRoad(r)).toBe(r)
  })
  it('are raided by themselves, and fall after three lost nights', () => {
    const r = realm('cave')
    Object.assign(r.places.cave!, { threat: 1, beavers: [] })
    const once = run(r, 120)
    expect(once.places.cave).toMatchObject({ hold: 2, report: { won: false } })
    Object.assign(once.places.cave!, { threat: 1, hold: 1 })
    let next = goTo(once, 'cave')
    for (let now = 121; now <= 240; now++) next = advanceRealm(next, now * 1000)
    expect(next.places.cave).toBeUndefined()
    expect(next).toMatchObject({ at: 'valley', fallen: 'cave' })
  })
  it('are safe while the player is away', () => {
    const away = advanceRealm(realm('cave', 'snow'), 86_400_000)
    expect(away.places.snow).toMatchObject({ hold: 3, raid: null })
    expect(away.places.snow!.threat).toBeGreaterThan(30)
  })
  it('survive saving', () => {
    const r = goTo(digTunnel(realm('cave', 'snow'), 'cave'), 'snow')
    const cave = markRock(r.places.cave!, t(20, 19), true)
    const loaded = decodeSave(encodeSave(put(r, cave)), 0)!
    expect(loaded.at).toBe('snow')
    expect(loaded.places.cave).toEqual(cave)
    expect(loaded.places.snow).toEqual(r.places.snow)
  })
  it('opens for older saves', () => {
    const { place, shared, rock, ...old } = village({ log: 5 })
    expect([place, shared.turn, rock]).toEqual(['valley', 0, []])
    const loaded = decodeSave(JSON.stringify({ version: 3, state: { ...old, trees: [] } }), 0)
    expect(loaded?.places.valley.stock.log).toBe(5)
    expect(loaded?.places.valley.trees.every((p) => p.kind === 'herb')).toBe(true)
  })
})

describe('the cave', () => {
  const cave = (): BaseState => realm('cave').places.cave!
  it('is solid rock until it is marked and dug', () => {
    const at = t(20, 19)
    expect(cave().rock[tileIndex(at)]).toBe(1)
    const busy = markRock(cave(), at, true)
    expect(markRock(busy, at, false).rock[tileIndex(at)]).toBe(1)
    expect(placeBuilding({ ...busy, stock: { ...busy.stock, ...rich } }, 'tower', at).buildings).toHaveLength(2)
    const dug = play({ ...busy, threat: 9999 }, 60)
    expect(dug.rock[tileIndex(at)]).toBe(0)
  })
  it('hides better ore further down', () => {
    const rows = (from: number, to: number) => Array.from({ length: COLS * (to - from) }, (_, i) => veinAt(t(i % COLS, from + Math.floor(i / COLS))))
    expect(rows(10, 18)).not.toContain('crystal')
    expect(rows(28, 34)).toContain('crystal')
    expect(LANDS.cave.deposits.some((d) => d.good === 'gold')).toBe(true)
  })
  it('is raided from the dug tunnels', () => {
    const night = play(startRaid({ ...cave(), beavers: [] }), 10)
    expect(night.raid!.foxes.length).toBeGreaterThan(0)
    expect(night.raid!.foxes.every((f) => night.rock[tileIndex(f.den)] === 0)).toBe(true)
  })
})

describe('other animals', () => {
  it('live in their own homes and have their own talent', () => {
    const snow = { ...realm('cave', 'snow').places.snow!, threat: 9999 }
    const placed = placeBuilding({ ...snow, stock: { ...snow.stock, ...rich } }, 'stable', t(15, 16))
    const yak = play(placed, 60).beavers.find((b) => b.species === 'yak')!
    expect(yak.grown).toBe(true)
    const [beaver] = snow.beavers
    expect(workSpeed(snow, { ...yak, job: 'gatherer' }, 'gatherer')).toBeGreaterThan(workSpeed(snow, { ...beaver!, tier: 1, job: 'gatherer' }, 'gatherer'))
    expect(placeBuilding(village(rich), 'stable', t(15, 16)).buildings).toHaveLength(3)
  })
})

describe('specialists and guilds', () => {
  const crew = (): BaseState => {
    const base = village(rich, [['guild', 14, 14, 1]], 2)
    const [b] = base.beavers
    return { ...base, beavers: [b!, { ...b!, id: 50, practice: { miner: 600 } }, { ...b!, id: 51, species: 'mole' }] }
  }
  it('get better with practice', () => {
    expect([0, 100, 500, 4999, 5000].map(rankOf)).toEqual([0, 1, 2, 3, 4])
    const [a, b] = crew().beavers
    expect(workSpeed(crew(), b!, 'miner') / workSpeed(crew(), a!, 'miner')).toBeCloseTo(1.25)
    practise(a!, 'miner', 5)
    expect(a!.practice.miner).toBe(5)
    const miner = { ...newBase(0), beavers: newBase(0).beavers.map((o) => ({ ...o, job: 'miner' as const })) }
    expect(play(miner, 60).beavers[0]!.practice.miner).toBeGreaterThan(5)
  })
  it('take in the most talented helper and let the least skilled go', () => {
    const one = staffGuild(crew(), 'miner', 1)
    expect(one.beavers.find((b) => b.job === 'miner')).toMatchObject({ species: 'mole' })
    const two = staffGuild(one, 'miner', 1)
    expect(two.beavers.filter((b) => b.job === 'miner').map((b) => b.id)).toEqual([50, 51])
    expect(staffGuild(two, 'miner', -1).beavers.filter((b) => b.job === 'miner').map((b) => b.id)).toEqual([51])
    expect(staffGuild(newBase(0), 'miner', -1).beavers[0]!.job).toBe('helper')
  })
  it('grow with the guild hall, for every place', () => {
    const none = village(rich, [], 2)
    expect(raiseGuild(none, 'miner')).toBe(none)
    const r = realm('cave')
    expect(guildMost(r.places.valley)).toBe(4)
    const next = put(r, raiseGuild(r.places.valley, 'miner'))
    expect(next.places.cave!.shared.guilds.miner).toBe(1)
    expect(next.places.valley.stock.iron).toBeLessThan(400)
  })
})

describe('charms', () => {
  it('offers three different cards after a chief, one of which can be kept', () => {
    const cards = drawCards({ seed: 5 }, 4)
    expect(new Set(cards).size).toBe(3)
    const strong = { ...village({ ...rich }, [['tower', 20, 16, 4], ['tower', 23, 16, 4], ['tower', 20, 13, 4]], 2), nights: 4, beavers: [] }
    const won = play(startRaid(strong), 60)
    expect(won.report?.won).toBe(true)
    expect(won.shared.offer).toHaveLength(3)
    const chosen = chooseCharm(won, won.shared.offer![0]!)
    expect(chosen.shared).toMatchObject({ offer: null, charms: [{ id: won.shared.offer![0] }] })
    expect(chooseCharm(chosen, 'golden')).toBe(chosen)
  })
  it('fade after a number of nights won', () => {
    const base = { ...village(rich, [['tower', 20, 16, 4], ['tower', 23, 16, 4]], 2), beavers: [] }
    const lucky = { ...base, shared: { ...base.shared, charms: [{ id: 'busy', left: 1 }, { id: 'whetstone', left: null }] } }
    expect(bonus(lucky, 'work')).toBeCloseTo(0.18)
    expect(bonus(play(startRaid(lucky), 60), 'work')).toBeCloseTo(CHARMS.whetstone!.effects.work!)
  })
})

describe('damage', () => {
  it('after a lost night is repaired by helpers', () => {
    const base = village({ log: 50, stone: 50 }, [['sawmill', 17, 17], ['kitchen', 13, 15]], 2)
    const lost = play(startRaid({ ...base, beavers: [] }), 60)
    expect(lost.report).toMatchObject({ won: false })
    expect(lost.buildings.filter((b) => b.site?.repair)).toHaveLength(lost.report!.damaged)
    expect(lost.report!.damaged).toBeGreaterThan(0)
    const fixed = play(repairBuildings({ ...lost, beavers: base.beavers, stock: { ...lost.stock, log: 50, stone: 50 } }, null), 90)
    expect(fixed.buildings.every((b) => !b.site)).toBe(true)
    expect(fixed.buildings.map((b) => b.level)).toEqual(base.buildings.map((b) => b.level))
    expect(moveBuilding(fixed, 100, t(16, 17)).buildings.find((b) => b.id === 100)?.x).toBe(16)
  })
})
