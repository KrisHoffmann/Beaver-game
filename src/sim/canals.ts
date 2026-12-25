import { canDig, isSource, machineOn, type BaseState, type Building } from './base'
import { BUILDINGS } from './catalog'
import { DIRS, dirBetween, neighbour, opposite, sameTile, tileIndex, type Dir, type Tile } from './map'

/**
 * Extend a dragged path towards the finger, one tile at a time.
 * Moving back over the path shortens it. Obstacles block it, and a machine ends it.
 */
export function extendPath(state: BaseState, path: readonly Tile[], target: Tile): Tile[] {
  const usable = (tile: Tile) => canDig(state, tile) || machineOn(state, tile) !== null
  if (path.length === 0) return usable(target) ? [target] : []
  const result = [...path]
  for (;;) {
    const last = result[result.length - 1]!
    if (sameTile(last, target)) return result

    const seen = result.findIndex((t) => sameTile(t, target))
    if (seen >= 0) return result.slice(0, seen + 1)
    const machine = machineOn(state, last)
    if (result.length > 1 && machine && machine !== machineOn(state, result[0]!)) return result

    const dx = Math.sign(target.x - last.x)
    const dy = Math.sign(target.y - last.y)
    const sideways = { x: last.x + dx, y: last.y }
    const upDown = { x: last.x, y: last.y + dy }
    const wide = Math.abs(target.x - last.x) >= Math.abs(target.y - last.y)
    const next = (wide ? [sideways, upDown] : [upDown, sideways]).find(
      (t) => usable(t) && !result.some((r) => sameTile(r, t)),
    )
    if (!next) return result
    result.push(next)
  }
}

/**
 * Turn a drag into what the player most likely meant:
 * - tiles inside the machine where it started or ended are dropped, except the one at the door;
 * - drawn backwards (from the barn, or into a source): flip it;
 * - started or ended right beside one fitting machine: connect to it.
 */
export function completePath(state: BaseState, drawn: readonly Tile[]): Tile[] {
  const open = drawn.map((t) => canDig(state, t))
  const [first, last] = [open.indexOf(true), open.lastIndexOf(true)]
  if (first < 0) return []
  let path = drawn.slice(Math.max(0, first - 1), last + 2)

  const from = machineOn(state, path[0]!)
  const to = machineOn(state, path[path.length - 1]!)
  if (from?.kind === 'barn' || (isSource(to) && !isSource(from))) path = [...path].reverse()

  const beside = (tile: Tile, wanted: (b: Building) => boolean): Tile | undefined => {
    if (!canDig(state, tile) || state.canals[tileIndex(tile)]) return undefined
    const found = DIRS.map((d) => neighbour(tile, d)).filter((t) => {
      const machine = machineOn(state, t)
      return machine !== null && wanted(machine) && !path.some((p) => sameTile(p, t))
    })
    // Between two machines the intention is unclear, so leave the drag as it is.
    return found.length === 1 ? found[0] : undefined
  }
  const source = beside(path[0]!, (b) => b.kind !== 'barn')
  if (source) path = [source, ...path]
  const target = beside(path[path.length - 1]!, (b) => !isSource(b) && !(source && machineOn(state, source) === b))
  if (target) path = [...path, target]
  return path.length > 1 ? path : []
}

function branches(state: BaseState, at: Tile, dir: Dir): boolean {
  const canal = state.canals[tileIndex(at)]!
  const ahead = neighbour(at, canal.dir)
  const aside = state.canals[tileIndex(neighbour(at, dir))]
  return canal.dir !== dir && !canal.inlets.includes(dir) && aside?.dir !== opposite(dir) && Boolean(state.canals[tileIndex(ahead)] ?? machineOn(state, ahead))
}

/** Dig canals along a path. Ending on an existing canal joins it without turning it. */
export function drawCanal(state: BaseState, path: readonly Tile[]): BaseState {
  if (path.length < 2) return state
  const canals = [...state.canals]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    const dir = dirBetween(a, b)
    if (dir === null) return state

    const canalA = canals[tileIndex(a)]
    // Out of a canal that already leads somewhere: goods split up, and the old way stays.
    if (i === 1 && canalA && branches(state, a, dir)) canals[tileIndex(a)] = { ...canalA, fork: { dir, only: canalA.fork?.only ?? null, next: false } }
    else if (canDig(state, a)) {
      const inlets = (canalA?.inlets ?? []).filter((d) => d !== dir)
      canals[tileIndex(a)] = { item: canalA?.item ?? null, inlets, dir, fork: canalA?.dir === dir ? canalA.fork : null }
    }
    if (canDig(state, b)) {
      const canalB = canals[tileIndex(b)] ?? { dir, inlets: [], item: null, fork: null }
      const side = opposite(dir)
      const connect = machineOn(state, a) !== null && canalB.dir !== side && !canalB.inlets.includes(side)
      canals[tileIndex(b)] = connect ? { ...canalB, inlets: [...canalB.inlets, side] } : canalB
    }
  }
  return { ...state, canals }
}

/**
 * The drag so far, up to where the finger is now. On top of another building it always connects the two:
 * when the drawn line does not get there, the canal finds its own way around.
 */
export function dragPath(state: BaseState, path: readonly Tile[], target: Tile): Tile[] {
  const drawn = extendPath(state, path, target)
  const from = path[0] && machineOn(state, path[0])
  const to = machineOn(state, target)
  if (!from || !to || from === to) return drawn
  const there = machineOn(state, drawn[drawn.length - 1]!) === to && drawn.some((t) => canDig(state, t))
  return there ? drawn : (wayAround(state, from, to) ?? drawn)
}

/** Shortest new canal between two buildings that leaves other canals alone. */
function wayAround(state: BaseState, from: Building, to: Building): Tile[] | null {
  const free = (t: Tile) => canDig(state, t) && !state.canals[tileIndex(t)]
  const came = new Map<number, Tile | null>()
  const queue: Tile[] = []
  const { size } = BUILDINGS[from.kind]
  for (let i = 0; i < size * size; i++) {
    const tile = { x: from.x + (i % size), y: from.y + Math.floor(i / size) }
    came.set(tileIndex(tile), null)
    queue.push(tile)
  }
  for (let at = queue.shift(); at; at = queue.shift()) {
    const inside = machineOn(state, at) === from
    for (const d of DIRS) {
      const next = neighbour(at, d)
      const arrived = !inside && machineOn(state, next) === to
      if (came.has(tileIndex(next)) || (!arrived && !free(next))) continue
      came.set(tileIndex(next), at)
      if (!arrived) queue.push(next)
      else {
        const way: Tile[] = []
        for (let t: Tile | null | undefined = next; t; t = came.get(tileIndex(t))) way.unshift(t)
        return way
      }
    }
  }
  return null
}
