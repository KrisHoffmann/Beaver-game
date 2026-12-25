import { advance } from './advance'
import { BALANCE } from './balance'
import { canPay, makeBuilding, newBase, pay, storageCap, type BaseState, type Link } from './base'
import { growFamily, nameOf } from './beaver'
import { emptyStock, type Amounts, type Good } from './goods'
import { settle } from './refuge'
import { LANDS, PLACES, type PlaceId } from './lands'

/** All places together. The valley always exists; outposts come and go. */
export interface Realm {
  /** The place the player is looking at. */
  at: PlaceId
  places: { valley: BaseState } & Partial<Record<PlaceId, BaseState>>
  /** Goods have travelled between places up to this moment. */
  carriedAt: number
  /** An outpost that was just lost, until the player has read it. */
  fallen: PlaceId | null
  /** Parcels that were unpacked, so none counts twice. */
  received: number[]
}

export const newRealm = (now: number, seed = 1): Realm => ({ at: 'valley', places: { valley: newBase(now, seed) }, carriedAt: now, fallen: null, received: [] })
export const here = (realm: Realm): BaseState => realm.places[realm.at] ?? realm.places.valley
export const all = (realm: Realm): BaseState[] => PLACES.flatMap((p) => realm.places[p] ?? [])

/** Replace one place. What all places have in common is passed on to the others. */
export function put(realm: Realm, next: BaseState): Realm {
  const places = { ...realm.places, [next.place]: next } as Realm['places']
  const old = realm.places[next.place]
  for (const other of all(realm)) {
    if (other.place === next.place) continue
    if (other.shared.turn < next.shared.turn || other.hearts !== next.hearts && old?.hearts !== next.hearts) {
      places[other.place] = { ...other, shared: next.shared.turn > other.shared.turn ? next.shared : other.shared, hearts: next.hearts }
    }
  }
  return { ...realm, places }
}

/** Seconds that places out of sight may lag behind. */
const LAG_MS = 1000
const CARRY_MS = 5000

export function advanceRealm(realm: Realm, now: number): Realm {
  let next = realm
  for (const place of all(realm)) {
    if (place.place !== realm.at && now - place.updatedAt < LAG_MS) continue
    const current = next.places[place.place]!
    const moved = advance(current, now)
    if (moved !== current) next = put(next, moved)
    if (moved.hold <= 0) {
      const places = { ...next.places }
      delete places[place.place as Outpost]
      next = { ...next, places, at: next.at === place.place ? 'valley' : next.at, fallen: place.place }
      next = settle(next)
    }
  }
  const gap = now - next.carriedAt
  return gap >= CARRY_MS ? { ...carry(next, gap / 1000), carriedAt: now } : next
}

export const linkRate = ({ link }: BaseState): number =>
  !link ? 0 : link.kind === 'road' ? BALANCE.outpost.roadRate + BALANCE.outpost.tunnelRate[link.level - 1]! : BALANCE.outpost.tunnelRate[link.level - 1]!

/** Goods travel through tunnels and over roads, as far as there is room at the other end. */
function carry(realm: Realm, seconds: number): Realm {
  let next = realm
  for (const place of all(realm)) {
    const goods = Object.entries(place.flow) as [Good, 'home' | 'out'][]
    if (!place.link || goods.length === 0) continue
    const [home, outpost] = [{ ...next.places.valley.stock }, { ...next.places[place.place]!.stock }]
    const [homeCap, outpostCap] = [storageCap(next.places.valley), storageCap(place)]
    let room = Math.round(linkRate(place) * seconds)
    // One of each in turn, so a full shelf does not hold up the rest.
    for (let sent = true; room > 0 && sent; ) {
      sent = false
      for (const [good, way] of goods) {
        const [from, to, cap] = way === 'home' ? [outpost, home, homeCap] : [home, outpost, outpostCap]
        if (room <= 0 || from[good] < 1 || to[good] >= cap) continue
        from[good]--
        to[good]++
        room--
        sent = true
      }
    }
    next = { ...next, places: { ...next.places, valley: { ...next.places.valley, stock: home }, [place.place]: { ...next.places[place.place]!, stock: outpost } } }
  }
  return next
}

export interface Connection {
  outpost: Outpost
  link: Link
  flow: BaseState['flow']
}
/** Tunnels and roads that can be seen from where the player is. */
export const connections = (realm: Realm): Connection[] =>
  all(realm).flatMap((p) => (p.link && (realm.at === 'valley' || realm.at === p.place) ? [{ outpost: p.place as Outpost, link: p.link, flow: p.flow }] : []))

const O = BALANCE.outpost
export type Outpost = Exclude<PlaceId, 'valley'>
/** What each outpost is there for. */
export const FINDS: Record<Outpost, readonly Good[]> = { cave: ['iron', 'gold', 'crystal'], snow: ['gold', 'clam', 'herb'] }
export const foundCost = (place: Outpost): Amounts => O.found[place]!

/** Why an outpost cannot be founded yet, apart from its cost. */
export function foundLock(realm: Realm, place: Outpost): 'dam' | 'cave' | null {
  if (realm.places.valley.damLevel < O.foundDamLevel) return 'dam'
  return place === 'snow' && !realm.places.cave ? 'cave' : null
}

export function found(realm: Realm, place: Outpost, now: number): Realm {
  const { valley } = realm.places
  if (realm.places[place] || foundLock(realm, place) || !canPay(valley, foundCost(place))) return realm
  const land = LANDS[place]
  const outpost: BaseState = {
    ...newBase(now, valley.seed + place.length),
    place,
    shared: valley.shared,
    hearts: valley.hearts,
    stock: { ...emptyStock(), ...O.start[place] },
    rock: [...land.rock],
    trees: land.plants.map((p) => ({ ...p, regrow: 0 })),
    buildings: [
      makeBuilding(1, 'lodge', { x: 17, y: 11 }, 4),
      makeBuilding(2, 'barn', { x: 21, y: 14 }, 1),
      ...(place === 'snow' ? [makeBuilding(3, 'walrus', { x: 26, y: 10 }, 1)] : []),
    ],
    beavers: [],
    nextId: 4,
    threat: O.threatSeconds,
    flow: Object.fromEntries(FINDS[place].map((g) => [g, 'home'])),
  }
  // A whole family moves in, with names that the valley does not have yet.
  growFamily(outpost, outpost.buildings[0]!)
  outpost.beavers.forEach((b, i) => (b.name = nameOf(i + (place === 'cave' ? 14 : 20))))
  const paid = put(realm, pay(valley, foundCost(place)))
  return { ...paid, places: { ...paid.places, [place]: outpost } }
}

/** Cost of the next tunnel level, paid by the valley. */
export function tunnelCost(outpost: BaseState): Amounts | null {
  return O.tunnelCosts[outpost.link?.level ?? 0] ?? null
}
export function digTunnel(realm: Realm, place: Outpost): Realm {
  const outpost = realm.places[place]
  const cost = outpost && tunnelCost(outpost)
  if (!outpost || !cost || !canPay(realm.places.valley, cost)) return realm
  const link = { kind: outpost.link?.kind ?? ('tunnel' as const), level: (outpost.link?.level ?? 0) + 1 }
  return put(put(realm, pay(realm.places.valley, cost)), { ...outpost, link })
}
/** The expensive way: walls above ground, all the way to the snow. */
export function buildRoad(realm: Realm): Realm {
  const { snow, valley } = realm.places
  if (!snow || snow.link?.kind === 'road' || !canPay(valley, O.roadCost)) return realm
  return put(put(realm, pay(valley, O.roadCost)), { ...snow, link: { kind: 'road', level: Math.max(1, snow.link?.level ?? 1) } })
}

/** Switch a good: it stays, travels to the outpost, or goes home. A new outpost mostly needs things, but what is found there goes home first. */
export function setFlow(outpost: BaseState, good: Good): BaseState {
  const { [good]: way, ...rest } = outpost.flow
  const order = FINDS[outpost.place as Outpost].includes(good) ? (['home', 'out'] as const) : (['out', 'home'] as const)
  const next = way === undefined ? order[0] : way === order[0] ? order[1] : null
  return { ...outpost, flow: next ? { ...rest, [good]: next } : rest }
}

export const goTo = (realm: Realm, place: PlaceId): Realm => (realm.places[place] ? { ...realm, at: place } : realm)
