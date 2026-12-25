import { machineOn, type BaseState, type Canal } from './base'
import { RAW_GOODS, type RawGood } from './goods'
import { DIRS, isLand, neighbour, opposite, tileAt, tileIndex, type Dir } from './map'

/** A second way out of a canal: goods take turns, or one kind is picked out. */
export interface Fork {
  dir: Dir
  /** Only this good goes to the side; everything else goes straight on. */
  only: RawGood | null
  /** Taking turns: the next item goes to the side. */
  next: boolean
}

/** Sides where goods can leave: not where they come from, and not the way they already go. */
export function forkSides(state: BaseState, index: number): Dir[] {
  const canal = state.canals[index]
  if (!canal) return []
  return DIRS.filter((d) => {
    const tile = neighbour(tileAt(index), d)
    if (d === canal.dir || canal.inlets.includes(d) || !isLand(tile)) return false
    const next = state.canals[tileIndex(tile)]
    return next ? next.dir !== opposite(d) && next.fork?.dir !== opposite(d) : machineOn(state, tile) !== null
  })
}

/** Ways an item may leave, the best one first. */
export function waysOut({ dir, fork }: Canal, kind: RawGood): Dir[] {
  if (!fork) return [dir]
  if (fork.only) return [fork.only === kind ? fork.dir : dir]
  return fork.next ? [fork.dir, dir] : [dir, fork.dir]
}

const change = (state: BaseState, index: number, fork: Fork | null): BaseState =>
  ({ ...state, canals: state.canals.map((c, i) => (i === index && c ? { ...c, fork } : c)) })

/** Put a splitter here, turn it to another side, or take it away with null. */
export function setFork(state: BaseState, index: number, dir: Dir | null): BaseState {
  const canal = state.canals[index]
  if (!canal || (dir === null ? !canal.fork : !forkSides(state, index).includes(dir))) return state
  return change(state, index, dir === null ? null : { dir, only: canal.fork?.only ?? null, next: false })
}
/** Everything goes to the side from now on, without a splitter. */
export function reroute(state: BaseState, index: number): BaseState {
  const canal = state.canals[index]
  if (!canal?.fork) return state
  const { dir } = canal.fork
  return { ...state, canals: state.canals.map((c, i) => (i === index && c ? { ...c, dir, fork: null } : c)) }
}
export function setFilter(state: BaseState, index: number, only: RawGood | null): BaseState {
  const fork = state.canals[index]?.fork
  if (!fork || (only && !RAW_GOODS.includes(only)) || fork.only === only) return state
  return change(state, index, { ...fork, only })
}
