import type { BaseState } from './base'
import { BARRIERS, BUILDINGS } from './catalog'
import { LANDS } from './lands'
import { COLS, DAM_ROW, ROWS, tileAt, tileIndex, type Tile } from './map'

const STEPS = [[0, -1, 10], [1, 0, 10], [0, 1, 10], [-1, 0, 10], [1, -1, 14], [1, 1, 14], [-1, 1, 14], [-1, -1, 14]] as const

/** 1 where beavers cannot walk. Canals are fine: beavers swim. */
function obstacles(state: BaseState, fox: boolean): Uint8Array {
  const blocked = new Uint8Array(COLS * ROWS)
  blocked.fill(1, 0, (DAM_ROW + 1) * COLS)
  for (const t of LANDS[state.place].deposits) blocked[tileIndex(t)] = 1
  state.rock.forEach((r, i) => r && (blocked[i] = 1))
  for (const t of state.trees) if (t.regrow === 0 && t.kind === 'tree') blocked[tileIndex(t)] = 1
  state.decor.forEach((d, i) => {
    if (d === 'lantern' || (!fox && (d === 'fence' || d === 'wall' || d === 'ironwall'))) blocked[i] = 1
  })
  for (const b of state.buildings) {
    const { size } = BUILDINGS[b.kind]
    for (let i = 0; i < size * size; i++) blocked[tileIndex({ x: b.x + (i % size), y: b.y + Math.floor(i / size) })] = 1
  }
  return blocked
}

/**
 * Shortest walk to the nearest tile that is good enough, or null when there is none.
 * Foxes can go through barriers and canals, but prefer a way around when that is quicker.
 */
export function findPath(state: BaseState, from: Tile, isGoal: (tile: Tile) => boolean, fox = false): Tile[] | null {
  const blocked = obstacles(state, fox)
  const barrier = (index: number): number => (fox ? (BARRIERS[state.decor[index]!] ?? 0) : 0)
  const solid = (index: number): boolean => blocked[index] === 1 || barrier(index) > 0
  const start = tileIndex({ x: clamp(from.x, COLS), y: Math.max(DAM_ROW + 1, clamp(from.y, ROWS)) })
  const cost = new Int32Array(COLS * ROWS).fill(-1)
  const cameFrom = new Int32Array(COLS * ROWS).fill(-1)
  // Buckets by distance: simple, and quick because step costs are small whole numbers.
  const buckets: number[][] = [[start]]
  cost[start] = 0
  for (let distance = 0; distance < buckets.length; distance++) {
    for (const index of buckets[distance] ?? []) {
      if (cost[index] !== distance) continue
      const tile = tileAt(index)
      if (isGoal(tile) && (!blocked[index] || index === start)) return trace(cameFrom, index)
      for (const [dx, dy, length] of STEPS) {
        const x = tile.x + dx
        const y = tile.y + dy
        if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue
        const next = y * COLS + x
        // No squeezing diagonally past corners.
        if (blocked[next] || (dx && dy && (solid(tile.y * COLS + x) || solid(y * COLS + tile.x) || solid(next) || solid(index)))) continue
        const total = distance + (state.decor[next] === 'path' ? Math.round(length * 0.67) : length) + barrier(next) * 10 + (fox && state.canals[next] ? length : 0)
        if (cost[next]! >= 0 && cost[next]! <= total) continue
        cost[next] = total
        cameFrom[next] = index
        ;(buckets[total] ??= []).push(next)
      }
    }
  }
  return null
}

const clamp = (value: number, size: number): number => Math.min(size - 1, Math.max(0, Math.round(value)))

function trace(cameFrom: Int32Array, end: number): Tile[] {
  const path: Tile[] = []
  for (let i = end; cameFrom[i]! >= 0; i = cameFrom[i]!) path.unshift(tileAt(i))
  return path
}

/** Standing directly beside a square of tiles. */
export function beside(at: Tile, size: number, { x, y }: Tile): boolean {
  const inX = x >= at.x && x < at.x + size
  const inY = y >= at.y && y < at.y + size
  return (inX && (y === at.y - 1 || y === at.y + size)) || (inY && (x === at.x - 1 || x === at.x + size))
}

/** Move towards a tile. True on arrival. */
export function stride(who: Tile, to: Tile, distance: number): boolean {
  const [dx, dy] = [to.x - who.x, to.y - who.y]
  const left = Math.hypot(dx, dy)
  const part = left <= distance ? 1 : distance / left
  who.x += dx * part
  who.y += dy * part
  return part === 1
}
