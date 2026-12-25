import { BALANCE } from './balance'
import { canPay, pay, type BaseState } from './base'
import { newBeaver, type Beaver } from './beaver'
import { HOMES, type Species } from './catalog'
import { DISHES, GOODS, type Amounts, type Good } from './goods'
import { all, here, put, type Outpost, type Realm } from './realm'

/** A guard on loan, as it travels. */
export interface Volunteer {
  name: string
  species: Species
  tier: number
  practice: number
}

/** Something a member of the colony sent: goods or a guard. */
export interface Parcel {
  id: number
  from: string
  good: Good | null
  amount: number
  guard: Volunteer | null
}

const P = BALANCE.parcel
/** Goods the server lets through. */
export const SENDABLE = GOODS.filter((g) => !['crate', 'tool', 'wheel'].includes(g))
/** How much of a good fits in one parcel. The server knows the same limits. */
export const parcelMost = (good: Good): number =>
  (DISHES as readonly Good[]).includes(good) ? 1 : (P.rare as Amounts)[good] ?? P.most

/** Take goods out of the valley to send them away. */
export function packGoods(realm: Realm, good: Good, amount: number): Realm {
  const { valley } = realm.places
  if (amount < 1 || amount > parcelMost(good) || !canPay(valley, { [good]: amount })) return realm
  return put(realm, pay(valley, { [good]: amount }))
}
/** Put them back when sending did not work. */
export function unpackGoods(realm: Realm, goods: Amounts): Realm {
  const { valley } = realm.places
  return put(realm, { ...valley, stock: add(valley.stock, goods) })
}
const add = (stock: BaseState['stock'], goods: Amounts): BaseState['stock'] =>
  Object.fromEntries(GOODS.map((g) => [g, stock[g] + (goods[g] ?? 0)])) as BaseState['stock']

/** The best of the night watch trains a volunteer. The guard itself stays at home. */
export function volunteer(realm: Realm): Volunteer | null {
  const guards = all(realm).flatMap((p) => p.beavers).filter((b) => b.grown && !b.guest && b.job === 'guard')
  const best = guards.sort((a, b) => b.tier - a.tier || (b.practice.guard ?? 0) - (a.practice.guard ?? 0))[0]
  return best ? { name: best.name, species: best.species, tier: best.tier, practice: best.practice.guard ?? 0 } : null
}

/** Guests go where they are needed most: an outpost in danger first. */
export function whereNeeded(realm: Realm): BaseState {
  const danger = all(realm).filter((p) => p.place !== 'valley' && p.hold < BALANCE.outpost.hold).sort((a, b) => a.hold - b.hold)[0]
  return danger ?? here(realm)
}
export const inDanger = (realm: Realm): Outpost | null => {
  const place = whereNeeded(realm)
  return place.place !== 'valley' && place.hold < BALANCE.outpost.hold ? (place.place as Outpost) : null
}

/** Unpack what arrived. Each parcel counts once, however often it is delivered. */
export function receive(realm: Realm, parcels: readonly Parcel[]): Realm {
  let next = realm
  for (const parcel of parcels) {
    if (next.received.includes(parcel.id)) continue
    const { good, guard } = parcel
    if (good) next = unpackGoods(next, { [good]: Math.min(parcel.amount, parcelMost(good)) })
    else if (guard) {
      const place = whereNeeded(next)
      // No beds left: this one waits at the post office.
      if (place.beavers.filter((b) => b.guest).length >= P.guests) continue
      next = put(next, host(place, guard, parcel.from))
    }
    next = { ...next, received: [...next.received, parcel.id].slice(-P.remember) }
  }
  return next
}

function host(state: BaseState, guard: Volunteer, from: string): BaseState {
  const barn = state.buildings.find((b) => b.kind === 'barn')!
  const guest: Beaver = {
    ...newBeaver(state.nextId, barn.id, { x: barn.x, y: barn.y + 2 }, { tier: guard.tier as 1 | 2 | 3, grown: true }, 0, guard.species),
    name: guard.name, job: 'guard', practice: { guard: guard.practice }, guest: { from, nights: P.guardNights },
  }
  return { ...state, nextId: state.nextId + 1, beavers: [...state.beavers, guest] }
}

/** Read parcels from the server. Other players sent them, so nothing is taken for granted. */
export function readParcels(value: unknown): Parcel[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((v: Record<string, unknown> | null) => {
    if (typeof v !== 'object' || v === null || typeof v.id !== 'number') return []
    const good = GOODS.find((g) => g === v.good) ?? null
    const guard = readVolunteer(v.guard)
    if (!good && !guard) return []
    return [{ id: v.id, from: plainName(v.from) || 'A friend', good, amount: clamp(v.amount, 0, P.most), guard: good ? null : guard }]
  })
}
function readVolunteer(value: unknown): Volunteer | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  return {
    name: plainName(v.name) || 'Benny',
    species: Object.values(HOMES).find((s) => s === v.species) ?? 'beaver',
    tier: clamp(v.tier, 1, 3),
    practice: clamp(v.practice, 0, BALANCE.skill.ranks[BALANCE.skill.ranks.length - 1]!),
  }
}
export const plainName = (v: unknown): string => (typeof v === 'string' ? v.replace(/[^\p{L}\p{N} '_-]/gu, '').slice(0, 20) : '')
const clamp = (v: unknown, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.min(max, Math.max(min, v))) : min
