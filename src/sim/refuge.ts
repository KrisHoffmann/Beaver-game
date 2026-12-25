import { BALANCE } from './balance'
import type { BaseState } from './base'
import { growFamily, type Beaver } from './beaver'
import { HOMES } from './catalog'
import { all, put, type Outpost, type Realm } from './realm'

/** One more lost night and the outpost falls: time to choose who gets out. */
export const lastStand = (state: BaseState): boolean => state.place !== 'valley' && state.hold === 1

export const refugees = (realm: Realm, place: Outpost): Beaver[] => realm.places.valley.beavers.filter((b) => b.from?.place === place)

export function canEvacuate(realm: Realm, place: Outpost, id: number): boolean {
  const outpost = realm.places[place]
  const who = outpost?.beavers.find((b) => b.id === id)
  return Boolean(outpost && !outpost.raid && lastStand(outpost) && who?.grown && !who.guest && refugees(realm, place).length < BALANCE.outpost.evacuees)
}

/** Bring one animal to safety in the valley. The outpost has to do without it. */
export function evacuate(realm: Realm, place: Outpost, id: number): Realm {
  if (!canEvacuate(realm, place, id)) return realm
  const outpost = realm.places[place]!
  const who = outpost.beavers.find((b) => b.id === id)!
  const { valley } = realm.places
  const barn = valley.buildings.find((b) => b.kind === 'barn')!
  const left = put(realm, { ...outpost, beavers: outpost.beavers.filter((b) => b !== who), away: [...outpost.away, who.home] })
  const safe = { ...still(who), id: valley.nextId, home: barn.id, x: barn.x, y: barn.y + 2, from: { place, home: who.home } }
  return put(left, { ...left.places.valley, nextId: valley.nextId + 1, beavers: [...left.places.valley.beavers, safe] })
}

/** The danger is over: everybody who fled goes back. */
export function comeBack(realm: Realm, place: Outpost): Realm {
  const outpost = realm.places[place]
  const group = refugees(realm, place)
  if (!outpost || outpost.raid || group.length === 0) return realm
  const away = [...outpost.away]
  const back = group.map((b, i) => {
    const { from, ...rest } = still(b)
    const home = from!.home
    const spot = away.indexOf(home)
    if (spot >= 0) away.splice(spot, 1)
    const house = outpost.buildings.find((o) => o.id === home) ?? outpost.buildings[0]!
    return { ...rest, id: outpost.nextId + i, home, x: house.x, y: house.y + 2 }
  })
  const { valley } = realm.places
  const empty = put(realm, { ...valley, beavers: valley.beavers.filter((b) => !group.includes(b)) })
  const whole = { ...outpost, away, nextId: outpost.nextId + back.length, beavers: [...outpost.beavers, ...back] }
  for (const home of whole.buildings) if (HOMES[home.kind] && home.level > 0) growFamily(whole, home)
  return put(empty, whole)
}

/** After an outpost fell, whoever got out lives in the valley from now on. */
export function settle(realm: Realm): Realm {
  const { valley } = realm.places
  const lost = (b: Beaver) => b.from !== undefined && !all(realm).some((p) => p.place === b.from!.place)
  if (!valley.beavers.some(lost)) return realm
  return put(realm, { ...valley, beavers: valley.beavers.map((b) => { const { from, ...rest } = b; return from && lost(b) ? rest : b }) })
}

const still = (b: Beaver): Beaver => ({ ...b, task: null, path: [], work: 0, rest: 0 })
