import { BALANCE } from './balance'
import { covers, storageCap, type BaseState } from './base'
import type { Beaver } from './beaver'
import { BARRIERS, BUILDINGS } from './catalog'
import { GOODS, type Amounts, type Good } from './goods'
import { COLS, DAM_ROW, ROWS, tileIndex, type Tile } from './map'
import { random } from './random'
import { beside, findPath } from './walk'

export interface Fox extends Tile {
  id: number
  chief: boolean
  health: number
  full: number
  /** Where it came from, and where it flees to. */
  den: Tile
  path: Tile[]
  /** On its way in, taking goods, or running home with them. */
  phase: 'in' | 'steal' | 'out'
  /** Seconds spent biting or stealing. */
  work: number
  loot: { good: Good; count: number } | null
}

/** Something thrown from a watchtower. */
export interface Shot {
  tower: number
  fox: number
  damage: number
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
  stolen: Amounts
  /** Bites taken so far, per barrier tile. */
  bites: Record<number, number>
  /** Per guard: seconds until the next blow, and bruises since the last rest. */
  guards: Record<number, { wait: number; bruises: number }>
}

export interface NightReport {
  won: boolean
  chased: number
  total: number
  stolen: Amounts
  reward: Amounts
}

const R = BALANCE.raid

/** The foxes find the village once the first family has settled. */
export const foxesKnow = (state: BaseState): boolean =>
  state.nights > 0 || state.damLevel > 1 || state.buildings.some((b) => b.kind === 'lodge' && b.level > 1)

export const packSize = (nights: number): number => Math.min(R.mostFoxes, R.foxes + nights * R.foxesPerNight)
export const chiefComes = (nights: number): boolean => (nights + 1) % R.chiefEvery === 0
export const rewardFor = (nights: number): Amounts =>
  Object.fromEntries(Object.entries(R.reward).map(([good, n]) => [good, n + nights * (R.rewardPerNight[good as Good] ?? 0)]))

/** The player lets night fall. */
export function startRaid(state: BaseState): BaseState {
  if (state.raid || !foxesKnow(state)) return state
  const total = packSize(state.nights)
  const raid: Raid = { foxes: [], shots: [], waiting: total, total, spawnIn: 2, chased: 0, stolen: {}, bites: {}, guards: {} }
  // Everybody drops their work and comes home.
  return { ...state, raid, report: null, beavers: state.beavers.map((b) => ({ ...b, task: null, path: [], work: 0, rest: 0 })) }
}

/** One step of a night. Mutates the draft. */
export function stepRaid(draft: BaseState, seconds: number): void {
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
  raid.waiting--
  const chief = raid.waiting === 0 && chiefComes(draft.nights)
  const health = R.health * R.healthGrowth ** draft.nights * (chief ? R.chiefHealth : 1)
  const side = Math.floor(random(draft) * 3)
  const along = random(draft)
  const edge = side === 2
    ? { x: Math.floor(4 + along * (COLS - 8)), y: ROWS - 1 }
    : { x: side ? COLS - 1 : 0, y: Math.floor(DAM_ROW + 4 + along * (ROWS - DAM_ROW - 6)) }
  // Trees can fill the edge itself: start on the nearest open ground.
  const den = nearestOpen(draft, edge)
  raid.foxes.push({ id: draft.nextId++, chief, health, full: health, den, x: den.x, y: den.y, path: route(draft, den), phase: 'in', work: 0, loot: null })
}

function nearestOpen(draft: BaseState, edge: Tile): Tile {
  for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const tile = { x: edge.x + dx, y: edge.y + dy }
    if (tile.x < 0 || tile.x >= COLS || tile.y <= DAM_ROW || tile.y >= ROWS || draft.decor[tileIndex(tile)] || draft.canals[tileIndex(tile)]) continue
    if (findPath(draft, tile, (t) => t.x === tile.x && t.y === tile.y, true) && route(draft, tile).length > 0) return tile
  }
  return edge
}

function route(draft: BaseState, from: Tile): Tile[] {
  const barns = draft.buildings.filter((b) => b.kind === 'barn' && b.level > 0)
  return findPath(draft, from, (t) => barns.some((b) => beside(b, BUILDINGS.barn.size, t)), true) ?? []
}

function stepFox(draft: BaseState, raid: Raid, fox: Fox, seconds: number): void {
  if (fox.phase === 'steal') {
    fox.work += seconds
    if (fox.work < R.stealSeconds) return
    fox.loot = grab(draft, fox.chief ? R.loot * 3 : R.loot)
    if (fox.loot) raid.stolen[fox.loot.good] = (raid.stolen[fox.loot.good] ?? 0) + fox.loot.count
    fox.phase = 'out'
    fox.work = 0
    fox.path = findPath(draft, fox, (t) => t.x === fox.den.x && t.y === fox.den.y, true) ?? []
    return
  }
  const next = fox.path[0]
  if (!next) {
    if (fox.phase === 'in') {
      fox.phase = 'steal'
      fox.work = 0
    }
    return
  }
  const index = tileIndex(next)
  const strength = BARRIERS[draft.decor[index]!]
  if (strength) {
    fox.work += seconds
    if (fox.work < R.biteSeconds) return
    fox.work = 0
    raid.bites[index] = (raid.bites[index] ?? 0) + (fox.chief ? 3 : 1)
    if (raid.bites[index]! < strength) return
    draft.decor[index] = null
    delete raid.bites[index]
    return
  }
  // The player built something in the way: look for another route.
  if (draft.buildings.some((b) => covers(b, next))) {
    fox.path = fox.phase === 'in' ? route(draft, fox) : (findPath(draft, fox, (t) => t.x === fox.den.x && t.y === fox.den.y, true) ?? [])
    return
  }
  const swims = draft.canals[tileIndex({ x: Math.round(fox.x), y: Math.round(fox.y) })]
  if (stride(fox, next, R.speed * (swims ? R.swimSpeed : 1) * (fox.chief ? 0.8 : 1) * seconds)) fox.path.shift()
}

/** Move towards a tile. True on arrival. */
function stride(who: Tile, to: Tile, distance: number): boolean {
  const [dx, dy] = [to.x - who.x, to.y - who.y]
  const left = Math.hypot(dx, dy)
  const part = left <= distance ? 1 : distance / left
  who.x += dx * part
  who.y += dy * part
  return part === 1
}

/** Foxes take whatever there is most of. */
function grab(draft: BaseState, most: number): Fox['loot'] {
  const good = GOODS.reduce((best, g) => (draft.stock[g] > draft.stock[best] ? g : best))
  const count = Math.min(most, draft.stock[good])
  if (count === 0) return null
  draft.stock[good] -= count
  return { good, count }
}

function chaseOff(draft: BaseState, raid: Raid, fox: Fox): void {
  raid.chased++
  if (!fox.loot) return
  const { good, count } = fox.loot
  draft.stock[good] += count
  raid.stolen[good] = raid.stolen[good]! - count
}

const gap = (a: Tile, b: Tile): number => Math.hypot(a.x - b.x, a.y - b.y)

function stepGuard(draft: BaseState, raid: Raid, guard: Beaver, seconds: number): void {
  const G = BALANCE.guard
  const own = (raid.guards[guard.id] ??= { wait: 0, bruises: 0 })
  own.wait = Math.max(0, own.wait - seconds)
  const fox = raid.foxes.reduce<Fox | null>((best, f) => (f.health > 0 && (!best || gap(guard, f) < gap(guard, best)) ? f : best), null)
  if (!fox) return
  if (gap(guard, fox) <= G.reach) {
    guard.path = []
    if (own.wait > 0) return
    own.wait = G.seconds
    fox.health -= G.damage + G.damagePerTier * (guard.tier - 1)
    // Foxes fight back. A guard that has had enough sits down for a while.
    own.bruises += fox.chief ? 2 : 1
    if (own.bruises < G.bruises + G.bruisesPerTier * (guard.tier - 1)) return
    own.bruises = 0
    guard.rest = G.dizzySeconds
    return
  }
  if (own.wait <= 0 || guard.path.length === 0) {
    guard.path = findPath(draft, guard, (t) => gap(t, fox) <= G.reach * 0.8) ?? []
    own.wait = 0.5
  }
  const next = guard.path[0]
  if (next && stride(guard, next, BALANCE.walkSpeed * G.speed * seconds)) guard.path.shift()
}

function stepTowers(draft: BaseState, raid: Raid, seconds: number): void {
  const T = BALANCE.tower
  for (const shot of raid.shots) {
    shot.flown += seconds / T.flightSeconds
    const fox = raid.foxes.find((f) => f.id === shot.fox)
    if (shot.flown >= 1 && fox) fox.health -= shot.damage
  }
  raid.shots = raid.shots.filter((s) => s.flown < 1)
  for (const tower of draft.buildings) {
    if (tower.kind !== 'tower' || tower.level === 0) continue
    tower.work = Math.max(0, tower.work - seconds)
    if (tower.work > 0) continue
    // Aim at the fox that has come furthest.
    const near = raid.foxes.filter((f) => f.health > 0 && gap(tower, f) <= T.range[tower.level - 1]!)
    const fox = near.sort((a, b) => a.path.length - b.path.length)[0]
    if (!fox) continue
    tower.work = T.seconds
    raid.shots.push({ tower: tower.id, fox: fox.id, damage: T.damage[tower.level - 1]!, flown: 0 })
  }
}

function finish(draft: BaseState, raid: Raid): void {
  const won = raid.chased >= raid.total * R.winShare
  const reward = won ? rewardFor(draft.nights) : {}
  const cap = storageCap(draft)
  for (const good of GOODS) draft.stock[good] = Math.max(draft.stock[good], Math.min(cap, draft.stock[good] + (reward[good] ?? 0)))
  draft.report = { won, chased: raid.chased, total: raid.total, stolen: raid.stolen, reward }
  if (won) draft.nights++
  draft.raid = null
}
