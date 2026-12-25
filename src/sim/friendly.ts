import { BALANCE } from './balance'
import type { BaseState } from './base'
import type { Beaver } from './beaver'
import type { Side } from './fronts'
export type { Side }
import { GOODS, type Amounts } from './goods'
import type { RaiderKind } from './pack'
import type { NightReport } from './raid'
import { all, put, type Realm } from './realm'
import { workSpeed } from './village'

const F = BALANCE.friendly
export const SIDES: readonly Side[] = ['west', 'east', 'south']
export const STYLES = ['sneaky', 'strong', 'breakers'] as const
export type Style = (typeof STYLES)[number]
/** One raider kind after another. */
const PACKS: Record<Style, readonly RaiderKind[]> = { sneaky: ['thief'], strong: ['thief', 'boar', 'thief'], breakers: ['ram', 'thief', 'badger', 'thief'] }

/** Guards of a friend, dressed up as foxes. Nobody gets hurt. */
export interface Squad {
  side: Side
  style: Style
  /** Health of each of them. */
  strength: number[]
}
export const kindIn = ({ style }: Squad, n: number): RaiderKind => PACKS[style][n % PACKS[style].length]!

/** Our own guards that can go, the best first. */
export const fighters = (realm: Realm): Beaver[] =>
  all(realm).flatMap((p) => p.beavers.filter((b) => b.job === 'guard' && b.grown && !b.guest).map((b) => ({ b, power: workSpeed(p, b, 'guard') })))
    .sort((x, y) => y.power - x.power).slice(0, F.most).map(({ b }) => b)
export const squadOf = (realm: Realm, side: Side, style: Style): Squad => ({
  side, style, strength: fighters(realm).map((b) => Math.round(F.health * workSpeed(realm.places.valley, b, 'guard'))),
})
export const raidCost = (realm: Realm): Amounts => ({ herb: fighters(realm).length * F.herbsEach })

/** Our copy of the friend's village, with the pack on its way. */
export function startFriendly(state: BaseState, squad: Squad): BaseState {
  const total = squad.strength.length
  if (state.raid || !total) return state
  return {
    ...state, report: null, beavers: state.beavers.map((b) => ({ ...b, task: null, path: [], work: 0, rest: 0 })),
    raid: { foxes: [], shots: [], waiting: total, total, spawnIn: 1, chased: 0, smashed: 0, day: false, side: 0, stolen: {}, bites: {}, early: false, guards: {}, squad },
  }
}

/** What may really be taken along. The server knows the same limits. */
export function lootOf({ stolen }: Pick<NightReport, 'stolen'>): Amounts {
  let room = F.mostLoot
  return Object.fromEntries(GOODS.flatMap((g) => {
    const n = Math.min(stolen[g] ?? 0, F.mostPerGood, room)
    room -= Math.max(0, n)
    return n > 0 ? [[g, n]] : []
  }))
}
/** Three stars when hardly anybody was chased off, none when the village held. */
export function starsFor(chased: number, total: number): number {
  const share = total ? chased / total : 1
  return share >= BALANCE.raid.winShare ? 0 : share >= 0.35 ? 1 : share >= 0.15 ? 2 : 3
}

/** A raid that friends did on us while we were away. */
export interface Visitors {
  id: number
  from: string
  stars: number
  loot: Amounts
}
/** Take the loss, or the prize for holding out. Every raid counts once. */
export function settleRaids(realm: Realm, raids: readonly Visitors[]): Realm {
  let next = realm
  for (const raid of raids) {
    // Parcels have positive numbers, raids negative ones.
    if (next.received.includes(-raid.id)) continue
    const { valley } = next.places
    const loot = lootOf({ stolen: raid.loot })
    const stock = { ...valley.stock }
    for (const g of GOODS) stock[g] = Math.max(0, stock[g] - (loot[g] ?? 0) + (raid.stars ? 0 : (F.prize as Amounts)[g] ?? 0))
    next = { ...put(next, { ...valley, stock }), received: [...next.received, -raid.id].slice(-BALANCE.parcel.remember) }
  }
  return next
}
