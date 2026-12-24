import type * as Phaser from 'phaser'
import type { ItemKind } from '../sim/base'
import type { Dir, Tile } from '../sim/map'

export type G = Phaser.GameObjects.Graphics
export const WIDTH = 390
export const HEIGHT = 844
export const TILE = 48
export const MAP_X = 3
export const MAP_Y = 92
/** Sharp drawing on high-density phone screens. */
export const RES = Math.min(3, Math.max(1, window.devicePixelRatio || 1))

export const INK = 0x3b2a1e
export const IN_COLOUR = 0x2f7fd6
export const OUT_COLOUR = 0xf08a24

export const centre = ({ x, y }: Tile): Tile => ({ x: MAP_X + (x + 0.5) * TILE, y: MAP_Y + (y + 0.5) * TILE })

/** Same "random" number for the same tile every time, for scattering decoration. */
export function scatter(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453
  return n - Math.floor(n)
}

export function drawGoods(g: G, kind: ItemKind, x: number, y: number, size = 1): void {
  const w = 24 * size
  const h = 13 * size
  g.fillStyle(0x000000, 0.15).fillEllipse(x, y + h * 0.6, w, h * 0.7)
  if (kind === 'log') {
    g.fillStyle(0x6e4322).fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2)
    g.fillStyle(0x8d5a30).fillRoundedRect(x - w / 2 + 2 * size, y - h / 2 + 1, w * 0.6, h * 0.3, h * 0.15)
    g.fillStyle(0xe9bd82).fillCircle(x + w / 2 - h / 2, y, h / 2 - size)
    g.fillStyle(0xb98149).fillCircle(x + w / 2 - h / 2, y, h / 5)
  } else {
    g.fillStyle(0xb57a35).fillRoundedRect(x - w / 2, y - h / 2, w, h, 2 * size)
    g.fillStyle(0xf6d28c).fillRoundedRect(x - w / 2, y - h / 2, w, h * 0.7, 2 * size)
    g.fillStyle(0xd9a85c).fillRect(x - w / 2 + 2 * size, y - h * 0.2, w - 4 * size, Math.max(1, size))
  }
}

export function drawArrow(g: G, x: number, y: number, dir: Dir, colour: number, size = 7): void {
  const angle = ((dir - 1) * Math.PI) / 2
  const point = (along: number, across: number): [number, number] => [
    x + Math.cos(angle) * along - Math.sin(angle) * across,
    y + Math.sin(angle) * along + Math.cos(angle) * across,
  ]
  const tri = (s: number) => g.fillTriangle(...point(s, 0), ...point(-s * 0.7, -s), ...point(-s * 0.7, s))
  g.fillStyle(0xffffff)
  tri(size + 3)
  g.fillStyle(colour)
  tri(size)
}
