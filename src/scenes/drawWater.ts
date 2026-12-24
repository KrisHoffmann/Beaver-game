import { hasWater, type BaseState, type Canal, type FloatingItem } from '../sim/base'
import { COLS, DAM_ROW, canDig, neighbour, opposite, tileAt, type Dir, type Tile } from '../sim/map'
import { damTop } from './drawGround'
import { MAP_X, MAP_Y, TILE, centre, drawGoods, scatter, type G } from './view'

/** Everything that flows: pond ripples, canals with their goods, and leaks. */
export function drawWater(g: G, state: BaseState, time: number): void {
  drawRipples(g, state, time)
  state.canals.forEach((canal, i) => canal && drawCanal(g, state, tileAt(i), canal, time))
  state.canals.forEach((canal, i) => canal?.item && drawItem(g, tileAt(i), canal.dir, canal.item, time))
  for (const leak of state.leaks) drawLeak(g, state, leak.x, time)
}

function drawRipples(g: G, state: BaseState, time: number): void {
  const top = MAP_Y + (DAM_ROW - state.damLevel) * TILE + 22
  const height = damTop(state) - top - 6
  for (let i = 0; i < 5 + state.damLevel * 3; i++) {
    const x = MAP_X + 12 + scatter(i, 0, 8) * (COLS * TILE - 50) + Math.sin(time / 1400 + i) * 5
    g.lineStyle(2, 0xffffff, 0.22 + 0.18 * Math.sin(time / 700 + i * 2))
    const y = top + scatter(i, 0, 9) * height
    g.lineBetween(x, y, x + 12 + scatter(i, 0, 10) * 14, y)
  }
}

function edge(tile: Tile, dir: Dir): Tile {
  const a = centre(tile)
  const b = centre(neighbour(tile, dir))
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function drawCanal(g: G, state: BaseState, tile: Tile, canal: Canal, time: number): void {
  const wet = hasWater(state, tile)
  const c = centre(tile)
  const sides = new Set<Dir>([canal.dir, ...canal.inlets])
  for (const dir of [0, 1, 2, 3] as const) {
    const n = neighbour(tile, dir)
    if (canDig(n) && state.canals[n.y * COLS + n.x]?.dir === opposite(dir)) sides.add(dir)
  }
  const layers = [
    [38, 0xc9a56a],
    [32, 0x8a6238],
    [27, wet ? 0x4fb0d3 : 0xb1935c],
  ] as const
  for (const [width, colour] of layers) {
    g.fillStyle(colour).fillRoundedRect(c.x - width / 2, c.y - width / 2, width, width, 9)
    for (const dir of sides) {
      const e = edge(tile, dir)
      if (dir % 2 === 0) g.fillRect(c.x - width / 2, Math.min(c.y, e.y), width, 24)
      else g.fillRect(Math.min(c.x, e.x), c.y - width / 2, 24, width)
    }
  }
  const angle = ((canal.dir - 1) * Math.PI) / 2
  const at = (along: number, across: number): [number, number] => [
    c.x + Math.cos(angle) * along - Math.sin(angle) * across,
    c.y + Math.sin(angle) * along + Math.cos(angle) * across,
  ]
  const drift = wet ? ((time / 1100) % 1) * 18 - 9 : 0
  const alpha = wet ? 0.75 * (1 - Math.abs(drift) / 12) : 0.4
  g.lineStyle(3, 0xffffff, alpha)
  g.lineBetween(...at(drift - 3, -6), ...at(drift + 3, 0)).lineBetween(...at(drift - 3, 6), ...at(drift + 3, 0))
}

function drawItem(g: G, tile: Tile, dir: Dir, item: FloatingItem, time: number): void {
  const c = centre(tile)
  const e = edge(tile, item.progress < 0.5 ? item.from : dir)
  const away = Math.abs(item.progress - 0.5) * 2
  const bob = Math.sin(time / 260 + tile.x * 2 + tile.y) * 1.2
  drawGoods(g, item.kind, c.x + (e.x - c.x) * away, c.y + (e.y - c.y) * away + bob)
}

function drawLeak(g: G, state: BaseState, column: number, time: number): void {
  const x = centre({ x: column, y: DAM_ROW }).x
  const y = damTop(state) + 10
  const ground = MAP_Y + (DAM_ROW + 1) * TILE + 9
  g.fillStyle(0x5cb8d6, 0.85).fillEllipse(x, ground, 42 + Math.sin(time / 150) * 4, 15)
  g.fillStyle(0x2d1a0e).fillEllipse(x, y, 20, 12)
  g.fillStyle(0x7ed0ea).fillTriangle(x - 6, y, x + 6, y, x + 12, ground).fillTriangle(x - 6, y, x + 12, ground, x - 12, ground)
  for (let i = 0; i < 5; i++) {
    const t = (time / 500 + i / 5) % 1
    g.fillStyle(0xffffff, 0.9 - t * 0.6).fillCircle(x + (i - 2) * 9 * t, ground - Math.sin(t * Math.PI) * 13, 2.5)
  }
}
