import { BALANCE } from './balance'
import { canalSpeed, hasWater, type BaseState, type Building, type ItemKind } from './base'
import { stepDam } from './dam'
import { buildingAt, canDig, neighbour, opposite, tileAt, tileIndex, type Dir, type Tile } from './map'

/** Catch up to `now` in fixed steps, so the result does not depend on the frame rate. */
export function advance(state: BaseState, now: number): BaseState {
  // A device clock can move backwards; never take anything away for that.
  const gap = now - state.updatedAt
  if (gap < BALANCE.stepMs) return state
  if (gap <= 2 * BALANCE.replayMs) return replay(state, gap)

  // Long absence: let the canals settle, measure what one sample earns, and scale that up.
  const settled = replay(state, BALANCE.replayMs)
  const sampled = replay(settled, BALANCE.replayMs)
  const samples = (gap - BALANCE.replayMs) / BALANCE.replayMs
  const earn = (key: 'logs' | 'planks') =>
    Math.min(BALANCE.storageCap, settled[key] + Math.floor((sampled[key] - settled[key]) * samples))
  return { ...sampled, logs: earn('logs'), planks: earn('planks'), updatedAt: now }
}

function replay(state: BaseState, duration: number): BaseState {
  const draft = structuredClone(state)
  const steps = Math.floor(duration / BALANCE.stepMs)
  for (let i = 0; i < steps; i++) step(draft, BALANCE.stepMs / 1000)
  draft.updatedAt = state.updatedAt + steps * BALANCE.stepMs
  return draft
}

/** Mutates its argument; only ever called on the private copy made above. */
function step(draft: BaseState, seconds: number): void {
  stepDam(draft, seconds)
  moveItems(draft, seconds)
  for (const building of draft.buildings) {
    if (!hasWater(draft, building.tile)) continue
    work(building, seconds)
    release(draft, building)
  }
}

function moveItems(draft: BaseState, seconds: number): void {
  const distance = canalSpeed(draft) * seconds
  draft.canals.forEach((canal, index) => {
    const tile = tileAt(index)
    if (!canal?.item || !hasWater(draft, tile)) return
    canal.item.progress = Math.min(1, canal.item.progress + distance)
    if (canal.item.progress < 1) return
    if (deliver(draft, neighbour(tile, canal.dir), canal.item.kind, opposite(canal.dir))) {
      canal.item = null
    }
  })
}

/** Try to put an item on a tile. False means it has to wait. */
function deliver(draft: BaseState, to: Tile, kind: ItemKind, from: Dir): boolean {
  if (buildingAt(to)) {
    const building = draft.buildings.find((b) => b.tile.x === to.x && b.tile.y === to.y)
    return building ? accept(draft, building, kind) : false
  }
  if (!canDig(to) || !hasWater(draft, to)) return false
  const canal = draft.canals[tileIndex(to)]
  // Two canals pointing at each other block instead of bouncing items forever.
  if (!canal || canal.item || canal.dir === from) return false
  canal.item = { kind, progress: 0, from }
  return true
}

function accept(draft: BaseState, building: Building, kind: ItemKind): boolean {
  if (building.kind === 'sawmill' && kind === 'log' && building.input < BALANCE.sawInputBuffer) {
    building.input++
    return true
  }
  if (building.kind === 'storage') {
    const key = kind === 'log' ? 'logs' : 'planks'
    if (draft[key] >= BALANCE.storageCap) return false
    draft[key]++
    return true
  }
  return false
}

function work(building: Building, seconds: number): void {
  if (building.kind === 'storage' || building.kind === 'hut' || building.output >= BALANCE.outputBuffer) return
  if (building.kind === 'sawmill' && building.input === 0) return
  building.work += seconds
  if (building.work < (building.kind === 'trees' ? BALANCE.treeSeconds : BALANCE.sawSeconds)) return
  building.work = 0
  building.output++
  if (building.kind === 'sawmill') building.input--
}

function release(draft: BaseState, building: Building): void {
  if (building.output === 0) return
  const kind: ItemKind = building.kind === 'trees' ? 'log' : 'plank'
  for (let i = 0; i < 4; i++) {
    const dir = ((building.nextSide + i) % 4) as Dir
    const tile = neighbour(building.tile, dir)
    const side = opposite(dir)
    if (!canDig(tile) || !draft.canals[tileIndex(tile)]?.inlets.includes(side)) continue
    if (!deliver(draft, tile, kind, side)) continue
    building.output--
    building.nextSide = ((dir + 1) % 4) as Dir
    return
  }
}
