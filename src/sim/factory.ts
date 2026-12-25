import { BALANCE } from './balance'
import { canDig, storageCap, type BaseState, type Building } from './base'
import type { BuildingKind } from './catalog'
import type { RawGood } from './goods'
import { opposite, tileIndex, type Dir, type Tile } from './map'
import { farmPace } from './season'
import { RECIPES, doors } from './status'

type Needs = Partial<Record<RawGood, number>>
/** What a machine uses for one item. Some need two different goods at once. */
export const needsOf = (kind: BuildingKind): Needs => BALANCE.needs[kind] ?? {}
/** What comes out of a building. A dock ships whatever the player chose. */
export const productOf = (b: Building): RawGood | null => (b.kind === 'dock' ? b.ships : (RECIPES[b.kind].makes[0] ?? null))
/** Goods that some machine can use, so a dock can ship them. */
export const SHIPPABLE = [...new Set(Object.values(BALANCE.needs).flatMap((n) => Object.keys(n) as RawGood[]))]

const roomFor = (need: number): number => Math.max(BALANCE.inputBuffer, need * 2)

/** An item arrives at a building. False means it has to wait outside. */
export function accept(draft: BaseState, building: Building, kind: RawGood): boolean {
  if (building.kind === 'barn') {
    // A full shelf never blocks a shared canal: the surplus just floats on.
    if (draft.stock[kind] < storageCap(draft)) draft.stock[kind]++
    return true
  }
  const needs = BALANCE.needs[building.kind]
  if (!needs) return false
  const need = needs[kind]
  // Enough of this already: let it float on, so it never blocks what the machine is waiting for.
  if (!need || ((building.holds[kind] ?? 0) >= roomFor(need) && lacking(building).length > 0)) {
    if (building.passing.length >= BALANCE.passBuffer) return false
    building.passing.push(kind)
    return true
  }
  const held = building.holds[kind] ?? 0
  if (held >= roomFor(need)) return false
  building.holds[kind] = held + 1
  return true
}

/** Goods a machine is waiting for right now. */
export const lacking = (b: Building): RawGood[] =>
  (Object.entries(needsOf(b.kind)) as [RawGood, number][]).filter(([good, n]) => (b.holds[good] ?? 0) < n).map(([good]) => good)

/** Has one ingredient ready but waits for another. */
export const starved = (b: Building): RawGood | null => {
  const waits = lacking(b)
  return waits.length && waits.length < Object.keys(needsOf(b.kind)).length ? waits[0]! : null
}

export function work(draft: BaseState, building: Building, seconds: number): void {
  const { kind } = building
  const product = productOf(building)
  if (!product || building.output >= BALANCE.outputBuffer || lacking(building).length) return
  if (kind === 'dock' && draft.stock[product] < 1) return
  const grows = kind === 'nursery' || kind === 'berries' ? farmPace(draft) : 1
  building.work += grows * seconds * (1 + BALANCE.machineSpeedPerLevel * (building.level - 1))
  if (building.work < (BALANCE.workSeconds[kind] ?? Infinity)) return
  building.work = 0
  building.output++
  if (kind === 'dock') draft.stock[product]--
  for (const [good, n] of Object.entries(needsOf(kind)) as [RawGood, number][]) {
    const left = (building.holds[good] ?? 0) - n
    if (left > 0) building.holds[good] = left
    else delete building.holds[good]
  }
}

type Deliver = (draft: BaseState, to: Tile, kind: RawGood, from: Dir) => boolean
/** Put one item on a canal that leads away, taking turns between canals. */
export function release(draft: BaseState, building: Building, deliver: Deliver): void {
  const passing = building.passing[0]
  const kind = passing ?? (building.output > 0 ? productOf(building) : null)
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

/** Choose what a dock ships. What was already loaded goes back to the barn. */
export function chooseCargo(state: BaseState, id: number, good: RawGood | null): BaseState {
  const dock = state.buildings.find((b) => b.id === id)
  if (dock?.kind !== 'dock' || dock.ships === good || (good && !SHIPPABLE.includes(good))) return state
  const stock = { ...state.stock }
  if (dock.ships) stock[dock.ships] += dock.output
  return { ...state, stock, buildings: state.buildings.map((b) => (b === dock ? { ...b, ships: good, output: 0, work: 0 } : b)) }
}
