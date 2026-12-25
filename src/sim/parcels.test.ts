import { describe, expect, it } from 'vitest'
import { assignJob } from './beaver'
import { packGoods, readParcels, receive, volunteer, whereNeeded, type Parcel } from './parcels'
import { startRaid, stepRaid } from './raid'
import { newRealm, put, type Realm } from './realm'
import { comeBack, evacuate, refugees } from './refuge'
import { decodeSave, encodeSave } from './save'
import { advanceRealm, found } from './realm'
import { village } from './testkit'
import { staffGuild } from './village'

const rich = { log: 200, plank: 200, stone: 200, iron: 100, herb: 50 }
const home = (): Realm => put(newRealm(0), village(rich, [], 2))
const guard: Parcel = { id: 7, from: 'Sam', good: null, amount: 0, guard: { name: 'Otis', species: 'bear', tier: 3, practice: 600 } }
const goods: Parcel = { id: 8, from: 'Sam', good: 'plank', amount: 20, guard: null }

describe('parcels', () => {
  it('take goods from the valley, up to a limit per kind', () => {
    expect(packGoods(home(), 'plank', 20).places.valley.stock.plank).toBe(180)
    expect(packGoods(home(), 'plank', 21).places.valley.stock.plank).toBe(200)
    expect(packGoods(home(), 'iron', 11).places.valley.stock.iron).toBe(100)
    expect(packGoods(home(), 'gold', 1).places.valley.stock.gold).toBe(0)
  })
  it('count once, also after saving and loading', () => {
    const once = receive(home(), [goods])
    expect(once.places.valley.stock.plank).toBe(220)
    expect(receive(once, [goods])).toBe(once)
    const loaded = decodeSave(encodeSave(once), 0)!
    expect(receive(loaded, [goods]).places.valley.stock.plank).toBe(220)
  })
  it('from the server are checked, because others sent them', () => {
    expect(readParcels('no')).toEqual([])
    expect(readParcels([{ id: 1, from: '<b>x', good: 'cheese' }, { id: 2, from: '<b>x', good: 'log', amount: 1e9 }])).toEqual([{ id: 2, from: 'bx', good: 'log', amount: 20, guard: null }])
    expect(readParcels([{ id: 3, from: 'Sam', guard: { name: '<img>', species: 'dragon', tier: 99, practice: 1e12 } }])[0]!.guard).toEqual({ name: 'img', species: 'beaver', tier: 3, practice: 5000 })
  })
})

describe('guards on loan', () => {
  it('come from whoever has a guard, who stays at home', () => {
    expect(volunteer(home())).toBeNull()
    const base = village(rich)
    expect(volunteer(put(newRealm(0), assignJob(base, base.beavers[0]!.id, 'guard')))).toMatchObject({ name: base.beavers[0]!.name })
  })
  it('stay three nights, keep their job, and there is room for three', () => {
    const realm = receive(home(), [1, 2, 3, 4].map((id) => ({ ...guard, id })))
    const { valley } = realm.places
    expect(valley.beavers.filter((b) => b.guest)).toHaveLength(3)
    expect(realm.received).toEqual([1, 2, 3])
    const guest = valley.beavers.find((b) => b.guest)!
    expect(guest).toMatchObject({ name: 'Otis', species: 'bear', tier: 3, job: 'guard', guest: { from: 'Sam', nights: 3 } })
    expect(assignJob(valley, guest.id, 'miner')).toBe(valley)
    expect(staffGuild(valley, 'guard', -1)).toBe(valley)
    let now = decodeSave(encodeSave(realm), 0)!.places.valley
    expect(now.beavers.filter((b) => b.guest)).toHaveLength(3)
    for (const left of [3, 3, 0]) {
      now = structuredClone(startRaid(now))
      Object.assign(now.raid!, { waiting: 0, foxes: [] })
      stepRaid(now, 0.1)
      expect(now.beavers.filter((b) => b.guest)).toHaveLength(left)
    }
  })
  it('go to an outpost in danger', () => {
    const realm = found(home(), 'cave', 0)
    expect(whereNeeded(realm).place).toBe('valley')
    realm.places.cave!.hold = 1
    expect(receive(realm, [guard]).places.cave!.beavers.some((b) => b.guest)).toBe(true)
  })
})

describe('the last stand', () => {
  const danger = (): Realm => {
    const realm = found(home(), 'cave', 0)
    realm.places.cave!.hold = 1
    Object.assign(realm.places.cave!.beavers[0]!, { practice: { miner: 700 } })
    return realm
  }
  it('is the only moment to evacuate', () => {
    const calm = found(home(), 'cave', 0)
    expect(evacuate(calm, 'cave', calm.places.cave!.beavers[0]!.id)).toBe(calm)
    const realm = danger()
    const who = realm.places.cave!.beavers[0]!
    const after = evacuate(realm, 'cave', who.id)
    expect(after.places.cave!.beavers).not.toContainEqual(expect.objectContaining({ id: who.id }))
    expect(refugees(after, 'cave')).toMatchObject([{ name: who.name, practice: { miner: 700 } }])
  })
  it('does not fill the empty bed after loading, and everybody can go back', () => {
    const realm = danger()
    const before = realm.places.cave!.beavers
    const loaded = decodeSave(encodeSave(evacuate(realm, 'cave', before[0]!.id)), 0)!
    expect(loaded.places.cave!.beavers).toHaveLength(before.length - 1)
    const back = decodeSave(encodeSave(comeBack(loaded, 'cave')), 0)!
    expect(refugees(back, 'cave')).toHaveLength(0)
    const names = (list: typeof before) => list.map((b) => [b.name, b.grown, b.tier]).sort()
    expect(names(back.places.cave!.beavers)).toEqual(names(before))
  })
  it('lets at most three animals out', () => {
    let realm = danger()
    for (const b of realm.places.cave!.beavers) realm = evacuate(realm, 'cave', b.id)
    expect(refugees(realm, 'cave').length).toBeLessThanOrEqual(3)
    expect(refugees(realm, 'cave').every((b) => b.grown)).toBe(true)
  })
  it('makes refugees part of the valley when the outpost falls', () => {
    const realm = danger()
    const fled = evacuate(realm, 'cave', realm.places.cave!.beavers[0]!.id)
    fled.places.cave!.hold = 0
    const after = advanceRealm(fled, 5000)
    expect(after.fallen).toBe('cave')
    expect(after.places.valley.beavers.some((b) => b.practice.miner === 700 && !b.from)).toBe(true)
  })
})

describe('raids on outposts', () => {
  it('pay more when the player calls them early', () => {
    const { cave } = found(home(), 'cave', 0).places
    const night = (threat: number) => {
      const now = structuredClone(startRaid({ ...cave!, threat }))
      Object.assign(now.raid!, { waiting: 0, foxes: [], chased: now.raid!.total })
      stepRaid(now, 0.1)
      return now.report!.reward.iron!
    }
    expect(night(2000)).toBeGreaterThan(night(100))
  })
})
