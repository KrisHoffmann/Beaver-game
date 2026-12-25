import type { BaseState } from './base'
import { DIRS, buildingAt, canDig, dirBetween, isSource, machineAt, neighbour, opposite, tileIndex, type Tile } from './map'

const usable = (tile: Tile): boolean => canDig(tile) || machineAt(tile) !== null
const same = (a: Tile, b: Tile): boolean => a.x === b.x && a.y === b.y

/**
 * Extend a dragged path towards the finger, one tile at a time.
 * Moving back over the path shortens it. Rocks block it, and a building ends it.
 */
export function extendPath(path: readonly Tile[], target: Tile): Tile[] {
  if (path.length === 0) return usable(target) ? [target] : []
  const result = [...path]
  for (;;) {
    const last = result[result.length - 1]!
    if (same(last, target)) return result

    const seen = result.findIndex((t) => same(t, target))
    if (seen >= 0) return result.slice(0, seen + 1)
    if (result.length > 1 && buildingAt(last)) return result

    const dx = Math.sign(target.x - last.x)
    const dy = Math.sign(target.y - last.y)
    const sideways = { x: last.x + dx, y: last.y }
    const upDown = { x: last.x, y: last.y + dy }
    const wide = Math.abs(target.x - last.x) >= Math.abs(target.y - last.y)
    const next = (wide ? [sideways, upDown] : [upDown, sideways]).find(
      (t) => usable(t) && !result.some((r) => same(r, t)),
    )
    if (!next) return result
    result.push(next)
  }
}

/**
 * Turn a drag into what the player most likely meant:
 * - drawn backwards (from the storage, or into a source such as the trees): flip it;
 * - started right beside a machine that makes something: connect to it;
 * - ended right beside a machine that takes something: connect to it.
 */
export function completePath(state: BaseState, drawn: readonly Tile[]): Tile[] {
  if (drawn.length < 2) return [...drawn]
  const first = machineAt(drawn[0]!)
  const last = machineAt(drawn[drawn.length - 1]!)
  const backwards = first === 'storage' || (isSource(last) && !isSource(first))
  const path = backwards ? [...drawn].reverse() : [...drawn]

  const beside = (tile: Tile, kinds: (string | null)[]): Tile | undefined => {
    if (!canDig(tile) || state.canals[tileIndex(tile)]) return undefined
    const found = DIRS.map((d) => neighbour(tile, d)).filter(
      (t) => kinds.includes(machineAt(t)) && !path.some((p) => same(p, t)),
    )
    // Between two machines the intention is unclear, so leave the drag as it is.
    return found.length === 1 ? found[0] : undefined
  }
  const source = beside(path[0]!, ['trees', 'berries', 'otter', 'sawmill'])
  if (source) path.unshift(source)
  const target = beside(path[path.length - 1]!, ['sawmill', 'storage'])
  if (target) path.push(target)
  return path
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
    if (canDig(a)) {
      const inlets = (canalA?.inlets ?? []).filter((d) => d !== dir)
      canals[tileIndex(a)] = { item: canalA?.item ?? null, inlets, dir }
    }
    if (canDig(b)) {
      const canalB = canals[tileIndex(b)] ?? { dir, inlets: [], item: null }
      const side = opposite(dir)
      const connect = buildingAt(a) !== null && canalB.dir !== side && !canalB.inlets.includes(side)
      canals[tileIndex(b)] = connect ? { ...canalB, inlets: [...canalB.inlets, side] } : canalB
    }
  }
  return { ...state, canals }
}

export function removeCanal(state: BaseState, tile: Tile): BaseState {
  if (!canDig(tile) || !state.canals[tileIndex(tile)]) return state
  const canals = [...state.canals]
  canals[tileIndex(tile)] = null
  return { ...state, canals }
}
