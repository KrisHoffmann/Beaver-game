import { hasWater, type BaseState } from '../sim/base'
import { COLS, DAM_ROW, ROWS, buildingAt, isRock, type Tile } from '../sim/map'
import { MAP_X, MAP_Y, TILE, scatter, type G } from './view'

/** Everything that only changes when the water level does. */
export function drawGround(g: G, state: BaseState): void {
  g.clear()
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (y < DAM_ROW) drawPond(g, state, x, y)
    else drawLand(g, hasWater(state, { x, y }) || y === DAM_ROW, { x, y })
  }
  drawShore(g, state)
  drawDam(g, state)
}

const corner = (x: number, y: number) => ({ left: MAP_X + x * TILE, top: MAP_Y + y * TILE })

function drawPond(g: G, state: BaseState, x: number, y: number): void {
  const { left, top } = corner(x, y)
  const depth = state.damLevel - (DAM_ROW - y)
  if (depth < 0) {
    g.fillStyle((x + y) % 2 ? 0x86a856 : 0x8cae5c).fillRect(left, top, TILE, TILE)
    if (scatter(x, y, 1) < 0.55) drawPine(g, left + 12 + scatter(x, y, 2) * 24, top + 34)
    else drawTuft(g, left + 24, top + 26, 0x6f9145)
    return
  }
  g.fillStyle([0x5cb8d6, 0x43a2c8, 0x318ab4][depth] ?? 0x318ab4).fillRect(left, top, TILE, TILE)
}

function drawPine(g: G, x: number, y: number): void {
  g.fillStyle(0x000000, 0.12).fillEllipse(x, y + 5, 26, 9)
  g.fillStyle(0x6e4322).fillRect(x - 2, y, 5, 6)
  g.fillStyle(0x44743c).fillTriangle(x - 12, y + 1, x + 12, y + 1, x, y - 20)
  g.fillStyle(0x548a49).fillTriangle(x - 9, y - 9, x + 9, y - 9, x, y - 27)
}

function drawShore(g: G, state: BaseState): void {
  const y = MAP_Y + (DAM_ROW - state.damLevel) * TILE
  for (let i = 0; i < COLS * 2; i++) {
    const x = MAP_X + i * 24 + 12
    g.fillStyle(0xe2cf95).fillEllipse(x, y, 30, 12 + scatter(i, 1, 3) * 6)
  }
  for (let i = 0; i < COLS * 2; i++) {
    g.fillStyle(0x5cb8d6).fillEllipse(MAP_X + i * 24 + 12, y + 8, 30, 12)
  }
  for (const [x, dy] of [[34, 26], [352, 30], [250, 22]] as const) {
    g.fillStyle(0x4f9a4c).fillEllipse(x, y + dy, 20, 11)
    g.fillStyle(0x6cba62).fillEllipse(x - 1, y + dy - 1, 16, 8)
    g.fillStyle(0xf7a8c4).fillCircle(x + 3, y + dy - 4, 4)
    g.fillStyle(0xfff0a8).fillCircle(x + 3, y + dy - 4, 1.6)
  }
}

function drawLand(g: G, wet: boolean, tile: Tile): void {
  const { x, y } = tile
  const { left, top } = corner(x, y)
  const even = (x + y) % 2 === 0
  g.fillStyle(wet ? (even ? 0x9bd173 : 0x94ca6c) : even ? 0xdcc78a : 0xd6c083).fillRect(left, top, TILE, TILE)
  if (isRock(tile)) {
    g.fillStyle(0x000000, 0.15).fillEllipse(left + 25, top + 36, 44, 16)
    g.fillStyle(0x7d8590).fillEllipse(left + 24, top + 28, 38, 26)
    g.fillStyle(0xa5adb8).fillEllipse(left + 22, top + 23, 31, 19)
    g.fillStyle(0xc6ccd4).fillEllipse(left + 18, top + 19, 14, 7)
    if (wet) g.fillStyle(0x7fb85a).fillEllipse(left + 33, top + 36, 16, 7)
    return
  }
  if (buildingAt(tile) || y === DAM_ROW) return
  const px = left + 9 + scatter(x, y, 4) * 30
  const py = top + 12 + scatter(x, y, 5) * 26
  const roll = scatter(x, y, 6)
  if (!wet) {
    g.lineStyle(1.5, 0xb89f62).lineBetween(px, py, px + 9, py + 4).lineBetween(px + 5, py + 2, px + 3, py + 8)
  } else if (roll < 0.35) {
    g.fillStyle([0xffffff, 0xffd84d, 0xf7a8c4][Math.floor(scatter(x, y, 7) * 3)] ?? 0xffffff)
    for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]] as const) g.fillCircle(px + dx, py + dy, 2.4)
    g.fillStyle(0xf2a93b).fillCircle(px, py, 2)
  } else if (roll < 0.85) drawTuft(g, px, py, 0x74ac4f)
}

function drawTuft(g: G, x: number, y: number, colour: number): void {
  g.lineStyle(2, colour)
  g.lineBetween(x, y, x - 4, y - 6).lineBetween(x, y, x, y - 8).lineBetween(x, y, x + 4, y - 6)
}

export const damTop = (state: BaseState): number => MAP_Y + (DAM_ROW + 1) * TILE - 20 - state.damLevel * 7

function drawDam(g: G, state: BaseState): void {
  const bottom = MAP_Y + (DAM_ROW + 1) * TILE
  const top = damTop(state)
  const width = COLS * TILE
  g.fillStyle([0x5cb8d6, 0x43a2c8, 0x318ab4][state.damLevel - 1] ?? 0x318ab4)
  g.fillRect(MAP_X, MAP_Y + DAM_ROW * TILE, width, top - MAP_Y - DAM_ROW * TILE + 4)
  g.fillStyle(0x4a2f1b).fillRect(MAP_X, top, width, bottom - top)
  // Stacked logs, each row shifted like bricks.
  for (let row = 0, y = top; y < bottom - 4; row++, y += 9) {
    for (let x = MAP_X - (row % 2) * 24; x < MAP_X + width; x += 48) {
      const from = Math.max(MAP_X, x)
      const to = Math.min(MAP_X + width, x + 46)
      g.fillStyle([0x9a6636, 0x87572c, 0xa8733f][(row + Math.round(x / 48)) % 3] ?? 0x9a6636)
      g.fillRoundedRect(from, y, to - from, 8, 4)
      if (to === x + 46) g.fillStyle(0xe0b179).fillCircle(to - 4, y + 4, 3)
    }
  }
  g.fillStyle(0x000000, 0.14).fillRect(MAP_X, bottom, width, 5)
}
