import * as Phaser from 'phaser'
import { hasWater, type BaseState, type Canal, type FloatingItem } from '../sim/base'
import { COLS, DAM_ROW, ROWS, canDig, isRock, neighbour, opposite, tileAt, type Dir, type Tile } from '../sim/map'

export const TILE = 48
export const MAP_X = 3
export const MAP_Y = 92

type G = Phaser.GameObjects.Graphics
const centre = ({ x, y }: Tile): Tile => ({ x: MAP_X + (x + 0.5) * TILE, y: MAP_Y + (y + 0.5) * TILE })

/** Placeholder art, drawn from simple shapes. Objects show a front side for the angled view. */
export function drawMap(g: G, state: BaseState, time: number): void {
  g.clear()
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawGround(g, state, { x, y })
  drawDam(g, state)
  state.canals.forEach((canal, i) => canal && drawCanalTile(g, state, tileAt(i), canal, time))
  state.canals.forEach((canal, i) => canal?.item && drawItem(g, tileAt(i), canal.dir, canal.item))
  for (const { kind, tile } of state.buildings) {
    const c = centre(tile)
    const wet = hasWater(state, tile)
    if (kind === 'trees') drawTrees(g, c, wet)
    else drawHouse(g, c, wet, kind === 'sawmill' ? 0xd9843b : 0xb5483a)
  }
}

export function drawPath(g: G, path: readonly Tile[]): void {
  g.clear()
  for (const tile of path) {
    const c = centre(tile)
    g.fillStyle(0xffffff, 0.45).fillRoundedRect(c.x - 20, c.y - 20, 40, 40, 8)
  }
}

function drawGround(g: G, state: BaseState, tile: Tile): void {
  const left = MAP_X + tile.x * TILE
  const top = MAP_Y + tile.y * TILE
  const even = (tile.x + tile.y) % 2 === 0
  let colour: number
  if (tile.y < DAM_ROW) {
    const flooded = tile.y >= DAM_ROW - state.damLevel
    const depth = state.damLevel - (DAM_ROW - tile.y)
    colour = flooded ? ([0x4fa3c7, 0x3a8fb7, 0x2b769c][depth] ?? 0x2b769c) : even ? 0x8a9a5b : 0x839355
  } else if (hasWater(state, tile)) colour = even ? 0x8fc07f : 0x87b977
  else colour = even ? 0xc9b880 : 0xc2b078
  g.fillStyle(colour).fillRect(left, top, TILE, TILE)
  if (isRock(tile)) {
    g.fillStyle(0x6d7278).fillEllipse(left + 24, top + 30, 40, 28)
    g.fillStyle(0x9aa0a6).fillEllipse(left + 24, top + 22, 36, 24)
  }
}

function drawDam(g: G, state: BaseState): void {
  const top = MAP_Y + DAM_ROW * TILE
  const height = 10 + state.damLevel * 9
  g.fillStyle(0x5c3a20).fillRect(MAP_X, top + TILE - height, COLS * TILE, height)
  g.fillStyle(0x9a6a3c).fillRect(MAP_X, top + TILE - height - 14, COLS * TILE, 14)
  g.lineStyle(2, 0x47290f)
  for (let x = MAP_X + 12; x < MAP_X + COLS * TILE; x += 24) {
    g.lineBetween(x, top + TILE - height, x, top + TILE)
  }
}

function edge(tile: Tile, dir: Dir): Tile {
  const a = centre(tile)
  const b = centre(neighbour(tile, dir))
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function drawCanalTile(g: G, state: BaseState, tile: Tile, canal: Canal, time: number): void {
  const wet = hasWater(state, tile)
  const c = centre(tile)
  const sides = new Set<Dir>([canal.dir, ...canal.inlets])
  for (const dir of [0, 1, 2, 3] as const) {
    const n = neighbour(tile, dir)
    if (canDig(n) && state.canals[n.y * COLS + n.x]?.dir === opposite(dir)) sides.add(dir)
  }
  for (const [width, colour] of [[34, 0x6b5233], [26, wet ? 0x4fa3c7 : 0x9c8457]] as const) {
    g.fillStyle(colour).fillRect(c.x - width / 2, c.y - width / 2, width, width)
    for (const dir of sides) {
      const e = edge(tile, dir)
      const x = Math.min(c.x, e.x)
      const y = Math.min(c.y, e.y)
      if (dir % 2 === 0) g.fillRect(c.x - width / 2, y, width, 24)
      else g.fillRect(x, c.y - width / 2, 24, width)
    }
  }
  // Arrow drifting downstream; it stands still in a dry canal.
  const drift = wet ? ((time / 900) % 1) * 14 - 7 : 0
  const angle = ((canal.dir - 1) * Math.PI) / 2
  const at = (along: number, across: number) => ({
    x: c.x + Math.cos(angle) * along - Math.sin(angle) * across,
    y: c.y + Math.sin(angle) * along + Math.cos(angle) * across,
  })
  const [tip, a, b] = [at(drift + 5, 0), at(drift - 2, -6), at(drift - 2, 6)]
  g.lineStyle(3, 0xffffff, wet ? 0.6 : 0.35)
  g.lineBetween(a.x, a.y, tip.x, tip.y).lineBetween(b.x, b.y, tip.x, tip.y)
}

function drawItem(g: G, tile: Tile, dir: Dir, item: FloatingItem): void {
  const entering = item.progress < 0.5
  const c = centre(tile)
  const e = edge(tile, entering ? item.from : dir)
  const away = Math.abs(item.progress - 0.5) * 2
  const x = c.x + (e.x - c.x) * away
  const y = c.y + (e.y - c.y) * away
  if (item.kind === 'log') {
    g.fillStyle(0x5a3517).fillRoundedRect(x - 12, y - 6, 24, 13, 6)
    g.fillStyle(0xd9a766).fillCircle(x + 7, y, 5)
  } else {
    g.fillStyle(0xa8742f).fillRect(x - 12, y - 6, 24, 13)
    g.fillStyle(0xf3cf85).fillRect(x - 12, y - 7, 24, 9)
  }
}

function drawTrees(g: G, c: Tile, wet: boolean): void {
  for (const [dx, dy] of [[-11, -2], [11, -4], [0, 8]] as const) {
    g.fillStyle(0x6b4423).fillRect(c.x + dx - 3, c.y + dy, 6, 13)
    g.fillStyle(wet ? 0x2f7d46 : 0x8f8a4a)
    g.fillTriangle(c.x + dx - 12, c.y + dy + 4, c.x + dx + 12, c.y + dy + 4, c.x + dx, c.y + dy - 22)
  }
}

function drawHouse(g: G, c: Tile, wet: boolean, roof: number): void {
  g.fillStyle(wet ? 0xe8d3a8 : 0xb8ad94).fillRect(c.x - 19, c.y - 2, 38, 24)
  g.fillStyle(0x5a3517).fillRect(c.x - 6, c.y + 7, 12, 15)
  g.fillStyle(wet ? roof : 0x8d8478).fillRect(c.x - 22, c.y - 22, 44, 21)
}
