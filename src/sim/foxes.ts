import { BALANCE } from './balance'
import { covers, type BaseState } from './base'
import { BARRIERS, BUILDINGS } from './catalog'
import { GOODS } from './goods'
import { COLS, DIRS, ROWS, neighbour, tileIndex, type Tile } from './map'
import { TRAITS, targets, type RaiderKind } from './pack'
import { RAIDERS, type Fox, type Raid } from './raid'
import { bonus } from './village'
import { slowedBy } from './watch'
import { beside, findPath, stride } from './walk'

const R = BALANCE.raid

/** How raiders behave. Foxes, cave crawlers and wolves all work the same way. */
export function route(draft: BaseState, from: Tile, kind: RaiderKind = 'thief'): Tile[] {
  if (kind === 'ram') return findPath(draft, from, (t) => barrierBeside(draft, t) !== null, true) ?? []
  const wanted = targets(draft, kind)
  return wanted.length ? (findPath(draft, from, (t) => wanted.some((b) => beside(b, BUILDINGS[b.kind].size, t)), true) ?? []) : []
}
const wayHome = (draft: BaseState, fox: Fox): Tile[] => findPath(draft, fox, (t) => t.x === fox.den.x && t.y === fox.den.y, true) ?? []

function barrierBeside(draft: BaseState, tile: Tile): number | null {
  const found = DIRS.map((d) => neighbour(tile, d)).find(({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS && BARRIERS[draft.decor[tileIndex({ x, y })]!])
  return found ? tileIndex(found) : null
}

/** One bite or bump at a piece of wall. True when it breaks. */
function hit(draft: BaseState, raid: Raid, fox: Fox, index: number): boolean {
  const kind = draft.decor[index]!
  raid.bites[index] = (raid.bites[index] ?? 0) + (fox.chief ? 3 : TRAITS[fox.kind].bite)
  if (raid.bites[index]! < BARRIERS[kind]! * (1 + bonus(draft, 'wall'))) return false
  draft.decor[index] = null
  delete raid.bites[index]
  draft.rubble = [...draft.rubble.filter((r) => r.at !== index), { at: index, kind }]
  fox.broke++
  return true
}

/** A ram knocks over one piece of wall after another, which opens the way for the rest. */
function ram(draft: BaseState, raid: Raid, fox: Fox, seconds: number): void {
  const wall = barrierBeside(draft, { x: Math.round(fox.x), y: Math.round(fox.y) })
  if (wall !== null) {
    fox.work += seconds
    if (fox.work < R.biteSeconds) return
    if (!hit(draft, raid, fox, wall)) return void (fox.work = 0.001)
  }
  fox.work = 0
  fox.path = fox.broke < R.ramPieces ? route(draft, fox, 'ram') : []
  if (fox.path.length) return void (fox.phase = 'in')
  if (fox.broke < R.ramPieces && barrierBeside(draft, { x: Math.round(fox.x), y: Math.round(fox.y) }) !== null) return
  fox.phase = 'out'
  fox.path = wayHome(draft, fox)
}

/** Boars and badgers break one building and leave. If somebody was first, they look for another. */
function smash(draft: BaseState, raid: Raid, fox: Fox, seconds: number): void {
  const at = { x: Math.round(fox.x), y: Math.round(fox.y) }
  const target = targets(draft, fox.kind).find((b) => beside(b, BUILDINGS[b.kind].size, at))
  if (target) {
    fox.work += seconds
    if (fox.work < R.smashSeconds + R.smashSecondsPerLevel * target.level) return
    target.site = { done: 0, trips: 2, repair: true, owed: true }
    raid.smashed++
  }
  fox.work = 0
  fox.path = target ? [] : route(draft, fox, fox.kind)
  if (fox.path.length) return void (fox.phase = 'in')
  fox.phase = 'out'
  fox.path = wayHome(draft, fox)
}

export function stepFox(draft: BaseState, raid: Raid, fox: Fox, seconds: number): void {
  if (fox.phase === 'steal') {
    if (fox.kind === 'ram') return ram(draft, raid, fox, seconds)
    if (fox.kind !== 'thief') return smash(draft, raid, fox, seconds)
    fox.work += seconds
    if (fox.work < R.stealSeconds) return
    fox.loot = grab(draft, fox.chief || raid.squad ? R.loot * 3 : R.loot)
    if (fox.loot) raid.stolen[fox.loot.good] = (raid.stolen[fox.loot.good] ?? 0) + fox.loot.count
    fox.phase = 'out'
    fox.work = 0
    fox.path = wayHome(draft, fox)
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
  if (BARRIERS[draft.decor[index]!]) {
    fox.work += seconds
    if (fox.work < R.biteSeconds) return
    fox.work = 0
    hit(draft, raid, fox, index)
    return
  }
  // The player built something in the way: look for another route.
  if (draft.buildings.some((b) => covers(b, next))) {
    fox.path = fox.phase === 'in' ? route(draft, fox, fox.kind) : wayHome(draft, fox)
    return
  }
  const swims = draft.canals[tileIndex({ x: Math.round(fox.x), y: Math.round(fox.y) })]
  if (stride(fox, next, R.speed * RAIDERS[draft.place].speed * TRAITS[fox.kind].speed * (swims ? R.swimSpeed : 1) * (fox.chief ? 0.8 : 1) * slowedBy(draft, fox) * seconds)) fox.path.shift()
}

/** Foxes take whatever there is most of. */
function grab(draft: BaseState, most: number): Fox['loot'] {
  const good = GOODS.reduce((best, g) => (draft.stock[g] > draft.stock[best] ? g : best))
  const count = Math.min(most, draft.stock[good])
  if (count === 0) return null
  draft.stock[good] -= count
  return { good, count }
}

export function chaseOff(draft: BaseState, raid: Raid, fox: Fox): void {
  raid.chased++
  if (!fox.loot) return
  const { good, count } = fox.loot
  draft.stock[good] += count
  raid.stolen[good] = raid.stolen[good]! - count
}

