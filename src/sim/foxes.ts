import { BALANCE } from './balance'
import { covers, type BaseState } from './base'
import { BARRIERS, BUILDINGS } from './catalog'
import { GOODS } from './goods'
import { tileIndex, type Tile } from './map'
import { RAIDERS, type Fox, type Raid } from './raid'
import { bonus } from './village'
import { beside, findPath, stride } from './walk'

const R = BALANCE.raid

/** How raiders behave. Foxes, cave crawlers and wolves all work the same way. */
export function route(draft: BaseState, from: Tile): Tile[] {
  const barns = draft.buildings.filter((b) => b.kind === 'barn' && b.level > 0)
  return findPath(draft, from, (t) => barns.some((b) => beside(b, BUILDINGS.barn.size, t)), true) ?? []
}

export function stepFox(draft: BaseState, raid: Raid, fox: Fox, seconds: number): void {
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
    if (raid.bites[index]! < strength * (1 + bonus(draft, 'wall'))) return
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
  if (stride(fox, next, R.speed * RAIDERS[draft.place].speed * (swims ? R.swimSpeed : 1) * (fox.chief ? 0.8 : 1) * seconds)) fox.path.shift()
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

