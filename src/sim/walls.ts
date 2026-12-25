import { canPay, isFree, pay, type BaseState } from './base'
import { BARRIERS, DECOR, STRONGER, type DecorKind } from './catalog'
import { GOODS, type Amounts } from './goods'
import { COLS, DIRS, ROWS, neighbour, tileAt, tileIndex, type Tile } from './map'

/** Price of a stronger wall in the place of a weaker one: only the difference. */
export const upgradePrice = (from: DecorKind, to: DecorKind): Amounts =>
  Object.fromEntries(GOODS.flatMap((g) => {
    const more = (DECOR[to][g] ?? 0) - (DECOR[from][g] ?? 0)
    return more > 0 ? [[g, more]] : []
  }))

/** What it costs to put something on a tile, or null when that is not possible. */
export function decorPrice(state: BaseState, kind: DecorKind, tile: Tile): Amounts | null {
  if (isFree(state, tile)) return DECOR[kind]
  const now = state.decor[tileIndex(tile)]
  const stronger = now && (BARRIERS[kind] ?? 0) > (BARRIERS[now] ?? Infinity)
  return stronger ? upgradePrice(now, kind) : null
}

/** All pieces of the same kind that are joined to this one. */
export function joined(state: BaseState, start: number): number[] {
  const kind = state.decor[start]
  if (!kind || !BARRIERS[kind]) return []
  // Other walls and gates in between keep the line together.
  const seen = new Set([start])
  for (const at of seen) for (const d of DIRS) {
    const { x, y } = neighbour(tileAt(at), d)
    const next = tileIndex({ x, y })
    if (x >= 0 && x < COLS && y >= 0 && y < ROWS && BARRIERS[state.decor[next]!]) seen.add(next)
  }
  return [...seen].filter((i) => state.decor[i] === kind)
}

const swap = (state: BaseState, at: number, kind: DecorKind, cost: Amounts): BaseState =>
  canPay(state, cost) ? { ...pay(state, cost), decor: state.decor.map((d, i) => (i === at ? kind : d)) } : state

/** Strengthen one piece, or the whole line as far as the goods allow. */
export function upgradeWalls(state: BaseState, at: number, whole: boolean): BaseState {
  const from = state.decor[at]
  const to = from && STRONGER[from]
  if (!from || !to) return state
  return (whole ? joined(state, at) : [at]).reduce((s, i) => swap(s, i, to, upgradePrice(from, to)), state)
}

/** Put back what raiders broke, as far as the goods allow. */
export function rebuildWalls(state: BaseState): BaseState {
  let next = state
  const rubble = state.rubble.filter(({ at, kind }) => {
    // Something else stands there now.
    if (!isFree(state, tileAt(at))) return false
    const before = next
    next = swap(next, at, kind, DECOR[kind])
    return next === before
  })
  return rubble.length === state.rubble.length ? state : { ...next, rubble }
}
/** What it takes to put everything back. */
export const rubbleCost = ({ rubble }: BaseState): Amounts =>
  rubble.reduce<Amounts>((sum, { kind }) => Object.fromEntries(GOODS.flatMap((g) => {
    const n = (sum[g] ?? 0) + (DECOR[kind][g] ?? 0)
    return n ? [[g, n]] : []
  })), {})
