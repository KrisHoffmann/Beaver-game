import { BALANCE } from './balance'
import { canDig, canalSpeed, hasWater, isActive, machineOn, storageCap, type BaseState, type Building } from './base'
import { finishSite } from './build'
import type { BuildingKind } from './catalog'
import { stepDam } from './dam'
import type { Good, RawGood } from './goods'
import { stepKitchen } from './kitchen'
import { neighbour, opposite, tileAt, tileIndex, type Dir, type Tile } from './map'
import { doors } from './status'
import { stepRaid } from './raid'
import { stepBeavers } from './work'

/** Goods that keep coming in while the player is away. */
const EARNED: readonly Good[] = ['log', 'plank', 'stone', 'herb', 'fish', 'berry', 'iron', 'gold', 'crystal', 'clam']

/** Catch up to `now` in fixed steps, so the result does not depend on the frame rate. */
export function advance(state: BaseState, now: number): BaseState {
  // A device clock can move backwards; never take anything away for that.
  const gap = now - state.updatedAt
  if (gap < BALANCE.stepMs) return state
  if (gap <= 2 * BALANCE.replayMs) return replay(state, gap)

  // Long absence: let everything settle, measure what one sample earns, and scale that up.
  // Raiders never win a night that nobody watched, and give a warning after a long absence.
  const threat = state.threat === null ? null : Math.max(state.threat, BALANCE.outpost.graceSeconds + (2 * BALANCE.replayMs) / 1000)
  const settled = replay({ ...state, raid: null, threat }, BALANCE.replayMs)
  const sampled = replay(settled, BALANCE.replayMs)
  const samples = (gap - BALANCE.replayMs) / BALANCE.replayMs
  if (samples > BALANCE.sitesDoneAfterSamples) {
    for (const b of sampled.buildings) if (b.site && !b.site.owed) finishSite(sampled, b)
  }
  const cap = storageCap(sampled)
  for (const good of EARNED) {
    const earned = Math.max(0, Math.floor((sampled.stock[good] - settled.stock[good]) * samples))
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
  stepBeavers(draft, seconds)
  stepRaid(draft, seconds)
  stepKitchen(draft, seconds)
  moveItems(draft, canals, seconds)
  for (const building of draft.buildings) {
    if (!isActive(draft, building)) continue
    work(building, seconds)
    release(draft, building)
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
    if (deliver(draft, neighbour(tile, canal.dir), canal.item.kind, opposite(canal.dir))) canal.item = null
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

function accept(draft: BaseState, building: Building, kind: RawGood): boolean {
  if (building.kind === 'barn') {
    // A full shelf never blocks a shared canal: the surplus just floats on.
    if (draft.stock[kind] < storageCap(draft)) draft.stock[kind]++
    return true
  }
  if (building.kind !== 'sawmill') return false
  if (kind !== 'log') {
    if (building.passing.length >= BALANCE.passBuffer) return false
    building.passing.push(kind)
    return true
  }
  if (building.input >= BALANCE.sawInputBuffer) return false
  building.input++
  return true
}

const PRODUCTS: Partial<Record<BuildingKind, RawGood>> = { nursery: 'log', berries: 'berry', holt: 'fish', walrus: 'clam', sawmill: 'plank' }

function work(building: Building, seconds: number): void {
  const { kind } = building
  if (!PRODUCTS[kind]) return
  if (building.output >= BALANCE.outputBuffer) return
  if (kind === 'sawmill' && building.input === 0) return
  building.work += seconds * (1 + BALANCE.machineSpeedPerLevel * (building.level - 1))
  if (building.work < BALANCE.workSeconds[kind as keyof typeof BALANCE.workSeconds]) return
  building.work = 0
  building.output++
  if (kind === 'sawmill') building.input--
}

function release(draft: BaseState, building: Building): void {
  const passing = building.passing[0]
  const kind = passing ?? (building.output > 0 ? PRODUCTS[building.kind] : undefined)
  if (!kind) return
  const exits = doors(building)
  for (let i = 0; i < exits.length; i++) {
    const at = (building.nextExit + i) % exits.length
    const { tile, dir } = exits[at]!
    const side = opposite(dir)
    if (!canDig(draft, tile) || !draft.canals[tileIndex(tile)]?.inlets.includes(side)) continue
    if (!deliver(draft, tile, kind, side)) continue
    if (passing) building.passing.shift()
    else building.output--
    building.nextExit = (at + 1) % exits.length
    return
  }
}
