import { BALANCE } from './balance'
import { storageCap, type BaseState } from './base'
import { drawCards } from './charms'
import { stepGuard } from './defence'
import { stepTowers } from './watch'
import { chaseOff, route, stepFox } from './foxes'
import { kindIn, type Squad } from './friendly'
import { frontsOf, type Side } from './fronts'
import { GOODS, type Amounts, type Good } from './goods'
import type { PlaceId } from './lands'
import { TRAITS, kindOf, type RaiderKind } from './pack'
import { COLS, DAM_ROW, ROWS, tileAt, tileIndex, type Tile } from './map'
import { random } from './random'
import { bonus } from './village'
import { findPath } from './walk'

export interface Fox extends Tile {
  id: number
  kind: RaiderKind
  chief: boolean
  health: number
  full: number
  /** Where it came from, and where it flees to. */
  den: Tile
  path: Tile[]
  /** On its way in, taking goods, or running home with them. */
  phase: 'in' | 'steal' | 'out'
  /** Pieces of wall this one broke. */
  broke: number
  /** Seconds spent biting or stealing. */
  work: number
  loot: { good: Good; count: number } | null
}

/** Something thrown from a watchtower. */
export interface Shot {
  tower: number
  fox: number
  damage: number
  /** A big stone that hits everybody around. */
  splash?: boolean
  /** 0 at the tower, 1 when it lands. */
  flown: number
}

export interface Raid {
  foxes: Fox[]
  shots: Shot[]
  /** Foxes that still have to come out of the forest. */
  waiting: number
  total: number
  spawnIn: number
  chased: number
  /** Buildings broken so far. */
  smashed: number
  /** By daylight: a small pack, and everybody keeps working. */
  day: boolean
  /** Picks the side for thieves by daylight. */
  side: number
  /** Friends who raid us for fun, instead of real raiders. */
  squad?: Squad
  stolen: Amounts
  /** Bites taken so far, per barrier tile. */
  bites: Record<number, number>
  /** The player called them before the alarm. */
  early: boolean
  /** Per guard: seconds until the next blow, and bruises since the last rest. */
  guards: Record<number, { wait: number; bruises: number }>
}

export interface NightReport {
  won: boolean
  /** Buildings that need repair. */
  damaged: number
  chased: number
  total: number
  stolen: Amounts
  reward: Amounts
}

const R = BALANCE.raid
const D = BALANCE.day
/** From here on somebody must keep watch by day as well. */
export const dayRaids = (state: Pick<BaseState, 'place' | 'damLevel'>): boolean => state.place === 'valley' && state.damLevel >= D.fromDamLevel

/** Who raids each place, compared with the foxes of the valley. */
export const RAIDERS: Record<PlaceId, { health: number; speed: number; extra: number; reward: Amounts; rewardPerNight: Amounts }> = {
  valley: { health: 1, speed: 1, extra: 0, reward: { plank: 6, stone: 8 }, rewardPerNight: { plank: 2, stone: 3 } },
  cave: { health: 1.6, speed: 0.85, extra: 2, reward: { iron: 10, stone: 10 }, rewardPerNight: { iron: 3, stone: 3 } },
  snow: { health: 2.4, speed: 1.15, extra: 2, reward: { gold: 10, herb: 10 }, rewardPerNight: { gold: 3, herb: 3 } },
}

/** The foxes find the village once the first family has settled. */
export const foxesKnow = (state: BaseState): boolean =>
  state.place !== 'valley' || state.nights > 0 || state.damLevel > 1 || state.buildings.some((b) => b.kind === 'lodge' && b.level > 1)

export const packSize = ({ nights, place }: Pick<BaseState, 'nights' | 'place'>): number =>
  Math.min(R.mostFoxes, R.foxes + RAIDERS[place].extra + nights * R.foxesPerNight)
export const chiefComes = (nights: number): boolean => (nights + 1) % R.chiefEvery === 0
/** Calling the raiders before the alarm earns more. */
export const isEarly = (state: BaseState): boolean => state.threat !== null && state.threat > BALANCE.outpost.warnSeconds
export const rewardFor = (state: BaseState, early = isEarly(state)): Amounts => {
  const { reward, rewardPerNight } = RAIDERS[state.place]
  const more = 1 + bonus(state, 'reward') + (early ? BALANCE.outpost.earlyBonus : 0)
  return Object.fromEntries(Object.entries(reward).map(([good, n]) => [good, Math.round((n + state.nights * (rewardPerNight[good as Good] ?? 0)) * more)]))
}

/** The player lets night fall. */
export function startRaid(state: BaseState): BaseState {
  if (state.raid || !foxesKnow(state)) return state
  const draft = { ...state, beavers: state.beavers.map((b) => ({ ...b })) }
  begin(draft, isEarly(state))
  return draft
}

/** Mutates the draft. Everybody drops their work and comes home. */
function begin(draft: BaseState, early = false, day = false): void {
  const total = day ? Math.min(D.most, D.thieves + Math.floor(draft.nights / D.nightsPerThief)) : packSize(draft)
  draft.raid = { foxes: [], shots: [], waiting: total, total, spawnIn: 2, chased: 0, smashed: 0, day, side: day ? Math.floor(random(draft) * 50) : 0, stolen: {}, bites: {}, early, guards: {} }
  draft.report = null
  for (const b of draft.beavers) if (!day || b.job === 'guard') Object.assign(b, { task: null, path: [], work: 0, rest: 0 })
}

/** One step of a night. Mutates the draft. */
export function stepRaid(draft: BaseState, seconds: number): void {
  if (!draft.raid && draft.threat !== null) {
    draft.threat -= seconds
    if (draft.threat <= 0) begin(draft)
  }
  if (!draft.raid && dayRaids(draft) && foxesKnow(draft)) {
    draft.prowl -= seconds
    if (draft.prowl <= 0) {
      draft.prowl = D.seconds
      begin(draft, false, true)
    }
  }
  const { raid } = draft
  if (!raid) return
  raid.spawnIn -= seconds
  if (raid.waiting > 0 && raid.spawnIn <= 0) spawn(draft, raid)
  for (const fox of raid.foxes) stepFox(draft, raid, fox, seconds)
  for (const beaver of draft.beavers) {
    if (beaver.job === 'guard' && beaver.grown && beaver.rest <= 0) stepGuard(draft, raid, beaver, seconds)
  }
  stepTowers(draft, raid, seconds)
  for (const fox of raid.foxes) if (fox.health <= 0) chaseOff(draft, raid, fox)
  raid.foxes = raid.foxes.filter((f) => f.health > 0 && !(f.phase === 'out' && f.path.length === 0))
  if (raid.waiting === 0 && raid.foxes.length === 0) finish(draft, raid)
}

function spawn(draft: BaseState, raid: Raid): void {
  raid.spawnIn = Math.max(R.leastBetween, R.secondsBetween - draft.nights * R.secondsLessPerNight)
  const { squad } = raid
  const turn = raid.total - raid.waiting
  const kind = squad ? kindIn(squad, turn) : kindOf(draft, turn, raid.total)
  raid.waiting--
  const chief = raid.waiting === 0 && !raid.day && !squad && chiefComes(draft.nights)
  const health = squad ? squad.strength[turn]! * TRAITS[kind].health : (raid.day ? D.health : 1) * R.health * RAIDERS[draft.place].health * R.healthGrowth ** draft.nights * (chief ? R.chiefHealth : 1) * TRAITS[kind].health * (1 - bonus(draft, 'calm'))
  const den = draft.rock.length ? darkCorner(draft) : nearestOpen(draft, edgeTile(draft, raid))
  raid.foxes.push({ id: draft.nextId++, kind, chief, health, full: health, den, x: den.x, y: den.y, path: route(draft, den, kind), phase: 'in', broke: 0, work: 0, loot: null })
}

const EDGE: Record<Side, Tile> = { west: { x: 0, y: 20 }, east: { x: COLS - 1, y: 20 }, south: { x: 20, y: ROWS - 1 } }

/** The pack splits up evenly over the sides it comes from, a few tiles apart. */
function edgeTile(draft: BaseState, raid: Raid): Tile {
  // By daylight they come from another side every time.
  const fronts = raid.squad ? [{ side: raid.squad.side, at: EDGE[raid.squad.side] }] : raid.day ? frontsOf({ ...draft, nights: raid.side }).slice(0, 1) : frontsOf(draft)
  const { side, at } = fronts[raid.waiting % fronts.length]!
  const aside = Math.floor(random(draft) * 5) - 2
  return side === 'south'
    ? { x: Math.max(0, Math.min(COLS - 1, at.x + aside)), y: at.y }
    : { x: at.x, y: Math.max(DAM_ROW + 2, Math.min(ROWS - 1, at.y + aside)) }
}

/** In the cave they come out of the deepest tunnels that were dug. */
function darkCorner(draft: BaseState): Tile {
  const open = draft.rock.flatMap((r, i) => (r === 0 && i >= (DAM_ROW + 1) * COLS && !draft.decor[i] && !draft.canals[i] ? [tileAt(i)] : []))
  let best = { tile: { x: 13, y: 12 }, length: 0 }
  for (let i = 0; i < 12; i++) {
    const tile = open[Math.floor(random(draft) * open.length)]!
    const { length } = route(draft, tile)
    if (length > best.length) best = { tile, length }
  }
  return best.tile
}

/** Trees can fill the edge itself: start on the nearest open ground. */
function nearestOpen(draft: BaseState, edge: Tile): Tile {
  for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const tile = { x: edge.x + dx, y: edge.y + dy }
    if (tile.x < 0 || tile.x >= COLS || tile.y <= DAM_ROW || tile.y >= ROWS || draft.decor[tileIndex(tile)] || draft.canals[tileIndex(tile)]) continue
    if (findPath(draft, tile, (t) => t.x === tile.x && t.y === tile.y, true) && route(draft, tile).length > 0) return tile
  }
  return edge
}

function finish(draft: BaseState, raid: Raid): void {
  const won = raid.chased >= raid.total * R.winShare
  if (raid.squad) {
    draft.report = { won, damaged: raid.smashed, chased: raid.chased, total: raid.total, stolen: raid.stolen, reward: {} }
    draft.raid = null
    return
  }
  const reward = won ? rewardFor(draft, raid.early) : {}
  const cap = storageCap(draft)
  const share = raid.day ? D.reward : 1
  for (const good of GOODS) draft.stock[good] = Math.max(draft.stock[good], Math.min(cap, draft.stock[good] + Math.round((reward[good] ?? 0) * share)))
  // A visit by daylight is no night: nothing else changes.
  if (raid.day) return void (draft.raid = null)
  const { shared } = draft
  if (won) {
    if (chiefComes(draft.nights)) shared.offer ??= drawCards(draft, draft.nights)
    shared.charms = shared.charms.flatMap((c) => (c.left === null ? [c] : c.left > 1 ? [{ ...c, left: c.left - 1 }] : []))
    shared.turn++
    // The feast lasts until a chief is beaten at home. Then everybody gets hungry again.
    if (draft.place === 'valley' && chiefComes(draft.nights)) draft.hearts = { village: 0, otter: 0, walrus: 0 }
    draft.nights++
  }
  // Friends on loan go home after a few nights.
  draft.beavers = draft.beavers.flatMap((b) => (!b.guest ? [b] : b.guest.nights > 1 ? [{ ...b, guest: { ...b.guest, nights: b.guest.nights - 1 } }] : []))
  if (draft.place !== 'valley') draft.hold = won ? BALANCE.outpost.hold : draft.hold - 1
  if (draft.threat !== null) draft.threat = BALANCE.outpost.threatSeconds
  draft.report = { won, damaged: raid.smashed + (won ? 0 : damage(draft)), chased: raid.chased, total: raid.total, stolen: raid.stolen, reward }
  draft.raid = null
}

/** After a lost night one or two buildings need repair. Nothing is ever lost for good. */
function damage(draft: BaseState): number {
  const sound = draft.buildings.filter((b) => b.level > 0 && !b.site && !['barn', 'holt', 'walrus'].includes(b.kind))
  const first = Math.floor(random(draft) * sound.length)
  const hit = sound.filter((_, i) => i === first || random(draft) < 0.2).slice(0, 2)
  for (const b of hit) b.site = { done: 0, trips: 2, repair: true, owed: true }
  return hit.length
}
