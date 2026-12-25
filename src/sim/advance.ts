import { BALANCE } from './balance'
import { canalSpeed, hasWater, isActive, machineOn, storageCap, type BaseState } from './base'
import { finishSite } from './build'
import { stepDam } from './dam'
import { accept, release, work } from './factory'
import { DISHES, type Good, type RawGood } from './goods'
import { waysOut } from './forks'
import { stepMarket } from './market'
import { stepSeason } from './season'
import { stepHunger } from './hunger'
import { stepKitchen } from './kitchen'
import { neighbour, opposite, tileAt, tileIndex, type Dir, type Tile } from './map'
import { stepRaid } from './raid'
import { stepBeavers } from './work'

/** Goods that keep coming in while the player is away. */
const EARNED: readonly Good[] = ['log', 'plank', 'stone', 'herb', 'fish', 'berry', 'iron', 'gold', 'crystal', 'clam']
/** Made from goods that docks and the kitchen take out of the barn, so this stops when those run out. */
const MADE: readonly Good[] = ['crate', 'tool', 'wheel', ...DISHES]

/** Catch up to `now` in fixed steps, so the result does not depend on the frame rate. */
export function advance(state: BaseState, now: number): BaseState {
  // A device clock can move backwards; never take anything away for that.
  const gap = now - state.updatedAt
  if (gap < BALANCE.stepMs) return state
  if (gap <= 2 * BALANCE.replayMs) return replay(state, gap)

  // Long absence: let everything settle, measure what one sample earns, and scale that up.
  // Raiders never win a night that nobody watched, and give a warning after a long absence.
  const threat = state.threat === null ? null : Math.max(state.threat, BALANCE.outpost.graceSeconds + (2 * BALANCE.replayMs) / 1000)
  const prowl = Math.max(state.prowl, BALANCE.outpost.graceSeconds + (2 * BALANCE.replayMs) / 1000)
  const settled = replay({ ...state, raid: null, threat, prowl }, BALANCE.replayMs)
  const sampled = replay(settled, BALANCE.replayMs)
  const samples = (gap - BALANCE.replayMs) / BALANCE.replayMs
  if (samples > BALANCE.sitesDoneAfterSamples) {
    for (const b of sampled.buildings) if (b.site && !b.site.owed) finishSite(sampled, b)
  }
  const cap = storageCap(sampled)
  // Docks may use goods up faster than they come in.
  const lasts = Math.min(samples, ...EARNED.map((g) => settled.stock[g] / Math.max(1e-9, settled.stock[g] - sampled.stock[g])))
  for (const good of [...EARNED, ...MADE]) {
    const gain = sampled.stock[good] - settled.stock[good]
    if (gain < 0) {
      sampled.stock[good] = Math.max(0, Math.floor(settled.stock[good] + gain * samples))
      continue
    }
    const earned = Math.floor(gain * (MADE.includes(good) ? lasts : samples))
    sampled.stock[good] = Math.max(settled.stock[good], Math.min(cap, settled.stock[good] + earned))
  }
  sampled.updatedAt = now
  return sampled
}

function replay(state: BaseState, duration: number): BaseState {
  const draft = structuredClone(state)
  const steps = Math.floor(duration / BALANCE.stepMs)
  // Nothing in here digs or fills canals, so their places can be looked up once.
  const canals = draft.canals.flatMap((c, i) => (c ? [i] : []))
  for (let i = 0; i < steps; i++) step(draft, canals, BALANCE.stepMs / 1000)
  draft.updatedAt = state.updatedAt + steps * BALANCE.stepMs
  return draft
}

/** Mutates its argument; only ever called on the private copy made above. */
function step(draft: BaseState, canals: number[], seconds: number): void {
  stepDam(draft, seconds)
  stepSeason(draft, seconds)
  stepMarket(draft, seconds)
  stepHunger(draft, seconds)
  stepBeavers(draft, seconds)
  stepRaid(draft, seconds)
  stepKitchen(draft, seconds)
  moveItems(draft, canals, seconds)
  for (const building of draft.buildings) {
    if (!isActive(draft, building)) continue
    work(draft, building, seconds)
    release(draft, building, deliver)
  }
}

function moveItems(draft: BaseState, canals: number[], seconds: number): void {
  const distance = canalSpeed(draft) * seconds
  for (const index of canals) {
    const canal = draft.canals[index]
    if (!canal?.item) continue
    const tile = tileAt(index)
    if (!hasWater(draft, tile)) continue
    canal.item.progress = Math.min(1, canal.item.progress + distance)
    if (canal.item.progress < 1) continue
    const { kind } = canal.item
    const way = waysOut(canal, kind).find((dir) => deliver(draft, neighbour(tile, dir), kind, opposite(dir)))
    if (way === undefined) continue
    canal.item = null
    if (canal.fork) canal.fork.next = way !== canal.fork.dir
  }
}

/** Try to put an item on a tile. False means it has to wait. */
function deliver(draft: BaseState, to: Tile, kind: RawGood, from: Dir): boolean {
  const canal = draft.canals[tileIndex(to)]
  if (!canal) {
    const machine = machineOn(draft, to)
    return machine ? accept(draft, machine, kind) : false
  }
  // Two canals pointing at each other block instead of bouncing items forever.
  if (canal.item || canal.dir === from || !hasWater(draft, to)) return false
  canal.item = { kind, progress: 0, from }
  return true
}
