import { BALANCE } from './balance'
import { canalSpeed, hasWater, isActive, type BaseState, type Building } from './base'
import { stepDam } from './dam'
import { RAW_GOODS, type RawGood } from './goods'
import { stepKitchen } from './kitchen'
import { buildingAt, canDig, neighbour, opposite, tileAt, tileIndex, type BuildingKind, type Dir, type Tile } from './map'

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
  const stock = { ...sampled.stock }
  for (const good of RAW_GOODS) {
    const earned = Math.floor((sampled.stock[good] - settled.stock[good]) * samples)
    stock[good] = Math.min(BALANCE.storageCap, settled.stock[good] + earned)
  }
  return { ...sampled, stock, updatedAt: now }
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
  stepKitchen(draft, seconds)
  moveItems(draft, seconds)
  for (const building of draft.buildings) {
    if (!isActive(draft, building)) continue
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
function deliver(draft: BaseState, to: Tile, kind: RawGood, from: Dir): boolean {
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

function accept(draft: BaseState, building: Building, kind: RawGood): boolean {
  if (building.kind === 'storage') {
    // A full shelf never blocks a shared canal: the surplus just floats on.
    draft.stock[kind] = Math.min(BALANCE.storageCap, draft.stock[kind] + 1)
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

const PRODUCTS: Partial<Record<BuildingKind, RawGood>> = {
  trees: 'log',
  berries: 'berry',
  otter: 'fish',
  sawmill: 'plank',
}

function work(building: Building, seconds: number): void {
  const { kind } = building
  if (kind === 'storage' || kind === 'hut' || kind === 'kitchen') return
  if (building.output >= BALANCE.outputBuffer) return
  if (kind === 'sawmill' && building.input === 0) return
  building.work += seconds
  if (building.work < BALANCE.workSeconds[kind]) return
  building.work = 0
  building.output++
  if (kind === 'sawmill') building.input--
}

function release(draft: BaseState, building: Building): void {
  const passing = building.passing[0]
  const kind = passing ?? (building.output > 0 ? PRODUCTS[building.kind] : undefined)
  if (!kind) return
  for (let i = 0; i < 4; i++) {
    const dir = ((building.nextSide + i) % 4) as Dir
    const tile = neighbour(building.tile, dir)
    const side = opposite(dir)
    if (!canDig(tile) || !draft.canals[tileIndex(tile)]?.inlets.includes(side)) continue
    if (!deliver(draft, tile, kind, side)) continue
    if (passing) building.passing.shift()
    else building.output--
    building.nextSide = ((dir + 1) % 4) as Dir
    return
  }
}
