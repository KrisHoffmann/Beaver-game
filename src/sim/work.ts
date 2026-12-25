import { BALANCE } from './balance'
import { storageCap, type BaseState } from './base'
import type { Beaver, Job, Task } from './beaver'
import { finishSite } from './build'
import { BUILDINGS } from './catalog'
import type { Good } from './goods'
import { BOULDERS, DAM_ROW, sameTile, tileIndex, type Tile } from './map'
import { random } from './random'
import { beside, findPath } from './walk'

/** Every beaver walks, works or picks something new to do. Mutates the draft. */
export function stepBeavers(draft: BaseState, seconds: number): void {
  for (const tree of draft.trees) tree.regrow = Math.max(0, tree.regrow - seconds)
  for (const beaver of draft.beavers) {
    // During a raid guards are moved by the raid itself, unless they are dizzy.
    if (draft.raid && beaver.job === 'guard' && beaver.grown && beaver.rest <= 0) continue
    if (beaver.rest > 0) beaver.rest = Math.max(0, beaver.rest - seconds)
    else if (beaver.path.length > 0) walk(draft, beaver, seconds)
    else if (beaver.task) perform(draft, beaver, beaver.task, seconds)
    else choose(draft, beaver)
  }
}

export function workSpeed(state: BaseState, beaver: Beaver, trade: Job): number {
  const tier = 1 + BALANCE.speedPerTier * (beaver.tier - 1)
  const hearts = 1 + BALANCE.villageSpeedPerHeart * state.hearts.village
  return tier * hearts * (beaver.job === trade ? BALANCE.tradeBonus : 1)
}

function walk(draft: BaseState, beaver: Beaver, seconds: number): void {
  const next = beaver.path[0]!
  const onPath = draft.decor[tileIndex({ x: Math.round(beaver.x), y: Math.round(beaver.y) })] === 'path'
  const stride = BALANCE.walkSpeed * (onPath ? BALANCE.pathBonus : 1) * (beaver.grown ? 1 : 0.7) * seconds
  const [dx, dy] = [next.x - beaver.x, next.y - beaver.y]
  const left = Math.hypot(dx, dy)
  if (left > stride) {
    beaver.x += (dx / left) * stride
    beaver.y += (dy / left) * stride
    return
  }
  beaver.x = next.x
  beaver.y = next.y
  beaver.path.shift()
}

/** Set off towards a task. Returns false when it cannot be reached. */
function start(draft: BaseState, beaver: Beaver, task: Task, isGoal: (tile: Tile) => boolean): boolean {
  const path = findPath(draft, beaver, isGoal)
  if (!path) return false
  beaver.path = path
  beaver.task = task
  beaver.work = 0
  return true
}

function choose(draft: BaseState, beaver: Beaver): void {
  // Children only play, guards keep watch, and at night everybody stays close to home.
  if (!beaver.grown || beaver.job === 'guard' || (draft.raid && draft.leaks.length === 0)) return stroll(draft, beaver)
  if (beaver.carry) {
    if (!toBarn(draft, beaver, { kind: 'store' })) beaver.rest = 2
    return
  }
  const { job } = beaver
  const chores: (() => boolean)[] =
    job === 'lumberjack' ? [() => gather(draft, beaver, 'chop')]
    : job === 'miner' ? [() => gather(draft, beaver, 'mine')]
    : [() => repair(draft, beaver), () => build(draft, beaver), ...scarcest(draft, beaver)]
  if (!chores.some((chore) => chore())) stroll(draft, beaver)
}

/** Helpers and builders without building work gather whatever is short. */
function scarcest(draft: BaseState, beaver: Beaver): (() => boolean)[] {
  const both = [() => gather(draft, beaver, 'chop'), () => gather(draft, beaver, 'mine')]
  return draft.stock.stone < draft.stock.log ? both.reverse() : both
}

const isTaken = (draft: BaseState, at: Tile): boolean =>
  draft.beavers.some((b) => b.task && 'at' in b.task && sameTile(b.task.at, at))

function gather(draft: BaseState, beaver: Beaver, kind: 'chop' | 'mine'): boolean {
  if (draft.stock[kind === 'chop' ? 'log' : 'stone'] >= storageCap(draft)) return false
  const spots = (kind === 'chop' ? draft.trees.filter((t) => t.regrow === 0) : BOULDERS).filter((t) => !isTaken(draft, t))
  const near = (tile: Tile) => spots.find((s) => beside(s, 1, tile))
  const path = findPath(draft, beaver, (tile) => near(tile) !== undefined)
  if (!path) return false
  const spot = near(path[path.length - 1] ?? { x: Math.round(beaver.x), y: Math.round(beaver.y) })
  if (!spot) return false
  beaver.path = path
  beaver.task = { kind, at: { x: spot.x, y: spot.y } }
  beaver.work = 0
  return true
}

function repair(draft: BaseState, beaver: Beaver): boolean {
  const leak = draft.leaks.find((l) => !draft.beavers.some((b) => b.task?.kind === 'repair' && b.task.leak === l.x))
  if (!leak) return false
  return start(draft, beaver, { kind: 'repair', leak: leak.x }, (t) => t.y === DAM_ROW + 1 && t.x === leak.x)
}

function build(draft: BaseState, beaver: Beaver): boolean {
  const site = draft.buildings.find((b) => {
    if (!b.site) return false
    const helpers = draft.beavers.filter((o) => o.task && 'site' in o.task && o.task.site === b.id).length
    return helpers < b.site.trips - b.site.done
  })
  return site !== undefined && toBarn(draft, beaver, { kind: 'fetch', site: site.id })
}

function toBarn(draft: BaseState, beaver: Beaver, task: Task): boolean {
  const barns = draft.buildings.filter((b) => b.kind === 'barn' && b.level > 0)
  return start(draft, beaver, task, (t) => barns.some((b) => beside(b, BUILDINGS.barn.size, t)))
}

function stroll(draft: BaseState, beaver: Beaver): void {
  const home = draft.buildings.find((b) => b.id === beaver.home) ?? beaver
  const to = { x: Math.round(home.x - 2 + random(draft) * 5), y: Math.round(home.y - 1 + random(draft) * 5) }
  beaver.rest = 0.5 + random(draft) * 3
  start(draft, beaver, { kind: 'stroll' }, (t) => sameTile(t, to))
}

/** Work on a task after arriving. */
function perform(draft: BaseState, beaver: Beaver, task: Task, seconds: number): void {
  const done = (trade: Job, needed: number): boolean => {
    beaver.work += seconds * workSpeed(draft, beaver, trade)
    return beaver.work >= needed
  }
  const load = BALANCE.carry + BALANCE.carryPerTier * (beaver.tier - 1)
  switch (task.kind) {
    case 'chop': {
      const tree = draft.trees.find((t) => sameTile(t, task.at))
      if (!tree || tree.regrow > 0) return finish(beaver)
      if (!done('lumberjack', BALANCE.chopSeconds)) return
      tree.regrow = BALANCE.treeRegrowSeconds
      return finish(beaver, { good: 'log', count: load })
    }
    case 'mine':
      if (done('miner', BALANCE.mineSeconds)) finish(beaver, { good: 'stone', count: load })
      return
    case 'store':
      if (beaver.carry) {
        const { good, count } = beaver.carry
        draft.stock[good] = Math.max(draft.stock[good], Math.min(storageCap(draft), draft.stock[good] + count))
      }
      return finish(beaver)
    case 'fetch': {
      const site = draft.buildings.find((b) => b.id === task.site)
      if (!site?.site) return finish(beaver)
      // The material was paid for when the site was placed; this is it on its way.
      const good: Good = site.site.done % 2 ? 'stone' : 'log'
      const { size } = BUILDINGS[site.kind]
      if (start(draft, beaver, { kind: 'build', site: site.id }, (t) => beside(site, size, t))) beaver.carry = { good, count: 0 }
      else {
        finish(beaver)
        beaver.rest = 2
      }
      return
    }
    case 'build': {
      const site = draft.buildings.find((b) => b.id === task.site)
      if (!site?.site) return finish(beaver)
      if (!done('builder', BALANCE.buildSeconds)) return
      site.site.done++
      if (site.site.done >= site.site.trips) finishSite(draft, site)
      return finish(beaver)
    }
    case 'repair': {
      const leak = draft.leaks.find((l) => l.x === task.leak)
      if (!leak) return finish(beaver)
      leak.repaired += seconds * workSpeed(draft, beaver, 'builder')
      if (leak.repaired < BALANCE.repairSeconds) return
      draft.leaks = draft.leaks.filter((l) => l !== leak)
      return finish(beaver)
    }
    case 'stroll':
      return finish(beaver)
  }
}

function finish(beaver: Beaver, carry: Beaver['carry'] = null): void {
  beaver.task = null
  beaver.work = 0
  beaver.carry = carry
}
